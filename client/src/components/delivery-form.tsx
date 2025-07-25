import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Eye, Save, CloudUpload, LogIn, Plus, Trash2 } from "lucide-react";
import { insertDeliveryTicketSchema, type InsertDeliveryTicket, type Product } from "@shared/schema";
import { SignatureCanvas } from "@/components/signature-canvas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { uploadToGoogleDrive, initializeGoogleDriveAuth, signInToGoogleDrive, isGoogleDriveSignedIn, getDriveFolders } from "@/lib/google-drive";
import { generateTicketPDF } from "@/lib/pdf-generator";

interface DeliveryFormProps {
  onPreview: (ticketData: any) => void;
}

export function DeliveryForm({ onPreview }: DeliveryFormProps) {
  const [signatureData, setSignatureData] = useState<string>("");
  const [isGoogleSignedIn, setIsGoogleSignedIn] = useState(false);
  const [driveFolders, setDriveFolders] = useState<Array<{id: string, name: string}>>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Function to load Google Drive folders
  const loadDriveFolders = async () => {
    console.log('loadDriveFolders called, isGoogleSignedIn:', isGoogleSignedIn);
    console.log('Google Drive status check:', isGoogleDriveSignedIn());
    
    // Check both local state and actual Google Drive status
    const actualSignedIn = isGoogleDriveSignedIn();
    if (!actualSignedIn) {
      console.log('Not actually signed in to Google Drive, skipping folder load');
      return;
    }
    
    console.log('Loading Google Drive folders...');
    setLoadingFolders(true);
    try {
      const folders = await getDriveFolders();
      console.log('Loaded folders:', folders);
      setDriveFolders([{ id: "root", name: "Root Folder" }, ...folders]);
      console.log('Folders set in state, total:', folders.length + 1);
    } catch (error) {
      console.error('Failed to load Drive folders:', error);
      toast({
        title: "Error",
        description: `Failed to load Google Drive folders: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive",
      });
    } finally {
      setLoadingFolders(false);
    }
  };

  useEffect(() => {
    // Initialize Google Drive auth on component mount
    initializeGoogleDriveAuth().then(() => {
      setIsGoogleSignedIn(isGoogleDriveSignedIn());
      if (isGoogleDriveSignedIn()) {
        loadDriveFolders();
      }
    }).catch((error) => {
      console.log('Google Drive not configured:', error.message);
    });
  }, []);

  const form = useForm<InsertDeliveryTicket>({
    resolver: zodResolver(insertDeliveryTicketSchema),
    defaultValues: {
      customTicketName: "",
      deliveryDate: new Date().toISOString().split('T')[0],
      shippingFrom: "",
      shippingTo: "",
      quantity: 1,
      productName: "",
      lotNumber: "",
      products: [{ quantity: 1, productName: "", packageType: "", lotNumber: "" }],
      comments: "",
      signatureData: "",
      status: "pending",
      driveFolderId: "",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "products",
  });

  const createTicketMutation = useMutation({
    mutationFn: async (data: InsertDeliveryTicket) => {
      // Map products data to maintain backward compatibility
      const submissionData = {
        ...data,
        signatureData: data.signatureData || signatureData, // Ensure signature data is included
        // Use first product for backward compatibility fields
        quantity: data.products[0]?.quantity || 1,
        productName: data.products[0]?.productName || "",
        lotNumber: data.products[0]?.lotNumber || "",
      };
      

      
      const response = await apiRequest("POST", "/api/tickets", submissionData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      form.reset();
      setSignatureData("");
      toast({
        title: "Success",
        description: "Delivery ticket created successfully!",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create delivery ticket. Please try again.",
        variant: "destructive",
      });
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (ticketId: number) => {
      const ticket = await apiRequest("GET", `/api/tickets/${ticketId}`);
      const ticketData = await ticket.json();
      

      
      // Generate PDF with custom name if provided
      const fileName = ticketData.customTicketName 
        ? `${ticketData.customTicketName}.pdf`
        : `ticket-${ticketData.ticketNumber}.pdf`;
      const pdfBlob = await generateTicketPDF(ticketData);
      
      // Upload to Google Drive with selected folder
      const selectedFolderId = ticketData.driveFolderId === "root" ? undefined : ticketData.driveFolderId;
      const driveFileId = await uploadToGoogleDrive(
        pdfBlob, 
        fileName, 
        selectedFolderId || undefined
      );
      
      // Update ticket with drive file ID
      const response = await apiRequest("POST", `/api/tickets/${ticketId}/upload`, {
        driveFileId: driveFileId,
      });
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets"] });
      toast({
        title: "Success",
        description: "Ticket uploaded to Google Drive successfully!",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload Error",
        description: "Failed to upload to Google Drive. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: InsertDeliveryTicket) => {
    if (!signatureData) {
      toast({
        title: "Signature Required",
        description: "Please capture customer signature before submitting.",
        variant: "destructive",
      });
      return;
    }

    const ticketData = { ...data, signatureData };
    createTicketMutation.mutate(ticketData);
  };

  const handlePreview = () => {
    const formData = form.getValues();
    if (!signatureData) {
      toast({
        title: "Signature Required",
        description: "Please capture customer signature before preview.",
        variant: "destructive",
      });
      return;
    }

    onPreview({ ...formData, signatureData });
  };

  const handleSaveDraft = async () => {
    const formData = form.getValues();
    const draftData = { ...formData, status: "draft" as const };
    createTicketMutation.mutate(draftData);
  };

  const handleGoogleSignIn = async () => {
    console.log('Starting Google Drive sign-in...');
    try {
      await signInToGoogleDrive();
      console.log('Sign-in completed, checking status...');
      
      const signedIn = isGoogleDriveSignedIn();
      console.log('Google Drive signed in status:', signedIn);
      setIsGoogleSignedIn(signedIn);
      
      if (signedIn) {
        console.log('Loading folders after sign-in...');
        await loadDriveFolders();
        toast({
          title: "Success",
          description: "Successfully signed in to Google Drive!",
        });
      } else {
        console.warn('Sign-in appeared to succeed but status check failed');
        toast({
          title: "Sign In Issue",
          description: "Sign-in completed but status verification failed. Try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Sign-in error:', error);
      toast({
        title: "Sign In Failed",
        description: "Failed to sign in to Google Drive. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleUploadToDrive = async () => {
    const formData = form.getValues();
    if (!signatureData) {
      toast({
        title: "Signature Required",
        description: "Please capture customer signature before uploading.",
        variant: "destructive",
      });
      return;
    }

    if (!isGoogleSignedIn) {
      toast({
        title: "Google Drive Sign In Required",
        description: "Please sign in to Google Drive first.",
        variant: "destructive",
      });
      return;
    }

    // First create the ticket
    const ticketData = { 
      ...formData, 
      signatureData, 
      status: "pending" as const,
      // Use first product for backward compatibility fields
      quantity: formData.products[0]?.quantity || 1,
      productName: formData.products[0]?.productName || "",
      lotNumber: formData.products[0]?.lotNumber || "",
    };
    try {
      const response = await apiRequest("POST", "/api/tickets", ticketData);
      const ticket = await response.json();
      
      // Then upload to Google Drive
      uploadMutation.mutate(ticket.id);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create ticket before upload. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <>
      {/* Delivery Ticket Form */}
      <div className="mt-6 dragon-card rounded-lg shadow-lg overflow-hidden">
        <div className="bg-dragon-green px-4 py-3">
          <h2 className="text-lg font-bold text-white flex items-center">
            <ClipboardList className="mr-2" size={20} />
            New Delivery Ticket
          </h2>
        </div>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="p-4 space-y-6">
            {/* Custom Ticket Name Field */}
            <FormField
              control={form.control}
              name="customTicketName"
              render={({ field }) => (
                <FormItem className="input-group relative">
                  <FormControl>
                    <Input
                      className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                      placeholder=" "
                      {...field}
                    />
                  </FormControl>
                  <FormLabel className="input-label">
                    Custom Ticket Name (optional)
                  </FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Date Field */}
            <FormField
              control={form.control}
              name="deliveryDate"
              render={({ field }) => (
                <FormItem className="input-group relative">
                  <FormControl>
                    <Input
                      type="date"
                      className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                      placeholder=" "
                      {...field}
                    />
                  </FormControl>
                  <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                    Delivery Date *
                  </FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Shipping From */}
            <FormField
              control={form.control}
              name="shippingFrom"
              render={({ field }) => (
                <FormItem className="input-group relative">
                  <FormControl>
                    <Input
                      className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                      placeholder=" "
                      {...field}
                    />
                  </FormControl>
                  <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                    Shipping From Location *
                  </FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Shipping To */}
            <FormField
              control={form.control}
              name="shippingTo"
              render={({ field }) => (
                <FormItem className="input-group relative">
                  <FormControl>
                    <Input
                      className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                      placeholder=" "
                      {...field}
                    />
                  </FormControl>
                  <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                    Shipping To Location *
                  </FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Products Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-gray-700">Products</h3>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => append({ quantity: 1, productName: "", packageType: "", lotNumber: "" })}
                  className="bg-dragon-green text-white hover:bg-dragon-green/90"
                >
                  <Plus size={16} className="mr-1" />
                  Add Product
                </Button>
              </div>

              {fields.map((field, index) => (
                <div key={field.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-gray-600">Product {index + 1}</span>
                    {fields.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => remove(index)}
                        className="text-red-600 border-red-600 hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    {/* Quantity */}
                    <FormField
                      control={form.control}
                      name={`products.${index}.quantity`}
                      render={({ field }) => (
                        <FormItem className="input-group relative">
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                              placeholder=" "
                              {...field}
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                            />
                          </FormControl>
                          <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                            Quantity *
                          </FormLabel>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Product Name */}
                    <FormField
                      control={form.control}
                      name={`products.${index}.productName`}
                      render={({ field }) => (
                        <FormItem className="input-group relative">
                          <FormControl>
                            <Input
                              className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                              placeholder=" "
                              {...field}
                            />
                          </FormControl>
                          <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                            Product Name *
                          </FormLabel>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Package Type */}
                    <FormField
                      control={form.control}
                      name={`products.${index}.packageType`}
                      render={({ field }) => (
                        <FormItem className="input-group relative">
                          <FormControl>
                            <Input
                              className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                              placeholder=" "
                              {...field}
                            />
                          </FormControl>
                          <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                            Package Type *
                          </FormLabel>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Lot Number */}
                    <FormField
                      control={form.control}
                      name={`products.${index}.lotNumber`}
                      render={({ field }) => (
                        <FormItem className="input-group relative">
                          <FormControl>
                            <Input
                              className="dragon-input w-full px-3 py-4 text-base placeholder-transparent"
                              placeholder=" "
                              {...field}
                            />
                          </FormControl>
                          <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                            Lot Number *
                          </FormLabel>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Google Drive Folder Selection */}
            {isGoogleSignedIn && (
              <FormField
                control={form.control}
                name="driveFolderId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-gray-300 text-sm font-medium">
                      Google Drive Folder (optional)
                    </FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="dragon-input w-full">
                          <SelectValue placeholder={loadingFolders ? "Loading folders..." : "Select folder or leave empty for root"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {driveFolders.map((folder) => (
                          <SelectItem key={folder.id} value={folder.id}>
                            {folder.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {/* Comments */}
            <FormField
              control={form.control}
              name="comments"
              render={({ field }) => (
                <FormItem className="input-group relative">
                  <FormControl>
                    <Textarea
                      rows={4}
                      className="dragon-input w-full px-3 py-4 text-base resize-none placeholder-transparent"
                      placeholder=" "
                      {...field}
                    />
                  </FormControl>
                  <FormLabel className="floating-label absolute left-3 top-4 text-gray-400">
                    Comments & Notes
                  </FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </div>

      {/* Customer Signature Section */}
      <SignatureCanvas onSignatureChange={setSignatureData} />

      {/* Google Drive Sign In */}
      {!isGoogleSignedIn && (
        <div className="mt-6 dragon-card rounded-lg p-4">
          <div className="text-center">
            <p className="text-gray-400 text-sm mb-3">
              Sign in to Google Drive to enable automatic ticket uploads
            </p>
            <Button 
              type="button" 
              className="w-full bg-dragon-green text-white hover:bg-dragon-green/90"
              onClick={handleGoogleSignIn}
            >
              <LogIn className="mr-2" size={16} />
              Sign in to Google Drive
            </Button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-6 space-y-3">
        <Button 
          type="button" 
          className="btn-dragon-primary w-full px-6 py-4 text-lg"
          onClick={handlePreview}
        >
          <Eye className="mr-2" size={20} />
          Preview Ticket
        </Button>
        
        <div className="grid grid-cols-2 gap-3">
          <Button 
            type="button" 
            variant="secondary"
            className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-3"
            onClick={handleSaveDraft}
            disabled={createTicketMutation.isPending}
          >
            <Save className="mr-2" size={16} />
            {createTicketMutation.isPending ? "Saving..." : "Save Draft"}
          </Button>
          
          <Button 
            type="button" 
            className={`px-4 py-3 ${isGoogleSignedIn ? 'btn-dragon-secondary' : 'bg-gray-500 hover:bg-gray-600 text-white cursor-not-allowed'}`}
            onClick={handleUploadToDrive}
            disabled={uploadMutation.isPending || !isGoogleSignedIn}
          >
            <CloudUpload className="mr-2" size={16} />
            {uploadMutation.isPending ? "Uploading..." : isGoogleSignedIn ? "Upload to Drive" : "Drive Sign In Required"}
          </Button>
        </div>
      </div>
    </>
  );
}
