import { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Eye, Save, CloudUpload, LogIn, Plus, Trash2, Folder, ChevronLeft, ChevronRight, LogOut } from "lucide-react";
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
import { uploadToGoogleDrive, initializeGoogleDriveAuth, signInToGoogleDrive, isGoogleDriveSignedIn, getDriveFolders, signOutGoogleDrive } from "@/lib/google-drive";
import { generateTicketPDF } from "@/lib/pdf-generator";

interface DeliveryFormProps {
  onPreview: (ticketData: any) => void;
}

export function DeliveryForm({ onPreview }: DeliveryFormProps) {
  const [signatureData, setSignatureData] = useState<string>("");
  const [isGoogleSignedIn, setIsGoogleSignedIn] = useState(false);
  const [driveFolders, setDriveFolders] = useState<Array<{id: string, name: string, hasSubfolders?: boolean, isShared?: boolean}>>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<string>("root");
  const [folderPath, setFolderPath] = useState<Array<{id: string, name: string}>>([{id: "root", name: "My Drive"}]);
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);
  const [showMMSDialog, setShowMMSDialog] = useState(false);
  const [mmsPhoneNumber, setMmsPhoneNumber] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Function to load Google Drive folders for current directory
  const loadDriveFolders = async (folderId: string = "root") => {
    console.log('loadDriveFolders called for folder:', folderId);
    
    const actualSignedIn = isGoogleDriveSignedIn();
    if (!actualSignedIn) {
      console.log('Not actually signed in to Google Drive, skipping folder load');
      return;
    }
    
    setLoadingFolders(true);
    try {
      const folders = await getDriveFolders(folderId === "root" ? undefined : folderId);
      console.log('Loaded folders for', folderId, ':', folders);
      setDriveFolders(folders);
      setCurrentFolderId(folderId);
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

  // Navigate into a subfolder
  const navigateToFolder = async (folderId: string, folderName: string) => {
    const newPath = [...folderPath, { id: folderId, name: folderName }];
    setFolderPath(newPath);
    await loadDriveFolders(folderId);
  };

  // Navigate back to parent folder
  const navigateBack = async () => {
    if (folderPath.length <= 1) return;
    
    const newPath = folderPath.slice(0, -1);
    setFolderPath(newPath);
    const parentId = newPath[newPath.length - 1].id;
    await loadDriveFolders(parentId);
  };

  // Select current folder for upload
  const selectCurrentFolder = () => {
    const currentFolder = folderPath[folderPath.length - 1];
    form.setValue("driveFolderId", currentFolder.id === "root" ? "root" : currentFolder.id);
    setShowFolderBrowser(false);
    
    const folderDisplayName = folderPath.map(f => f.name).join(" > ");
    toast({
      title: "Folder Selected",
      description: `Files will be saved to: ${folderDisplayName}`,
    });
  };

  useEffect(() => {
    // Initialize Google Drive auth on component mount and check for saved auth
    initializeGoogleDriveAuth().then(() => {
      const signedIn = isGoogleDriveSignedIn();
      setIsGoogleSignedIn(signedIn);
      if (signedIn) {
        console.log('Restored saved Google Drive authentication');
        loadDriveFolders("root");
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



  const mmsMutation = useMutation({
    mutationFn: async ({ ticketId, phoneNumber, pdfData }: { ticketId: number, phoneNumber: string, pdfData: string }) => {
      const response = await apiRequest("POST", `/api/tickets/${ticketId}/mms`, {
        phoneNumber: phoneNumber,
        pdfData: pdfData,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "MMS Sent",
        description: "PDF ticket sent successfully via multimedia message!",
      });
      setShowMMSDialog(false);
      setMmsPhoneNumber("");
    },
    onError: (error) => {
      toast({
        title: "MMS Error",
        description: "Failed to send PDF. Please check the phone number and try again.",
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

    // If we already have a saved ticket, just upload it
    let ticketId = createTicketMutation.data?.id;
    
    if (ticketId) {
      uploadMutation.mutate(ticketId);
      return;
    }

    // Otherwise create the ticket first, then upload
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
      uploadMutation.mutate(ticket.id);
    } catch (error) {
      console.error('Failed to create ticket:', error);
      toast({
        title: "Error",
        description: "Failed to create ticket before upload. Please try again.",
        variant: "destructive",
      });
    }
  };



  const handleSendMMS = async () => {
    if (!mmsPhoneNumber.trim()) {
      toast({
        title: "Phone Number Required",
        description: "Please enter a phone number.",
        variant: "destructive",
      });
      return;
    }

    if (!signatureData) {
      toast({
        title: "Signature Required",
        description: "Please capture customer signature before sending PDF.",
        variant: "destructive",
      });
      return;
    }

    // Check essential fields manually instead of full form validation
    const formData = form.getValues();
    const requiredFields = [
      { field: 'deliveryDate', value: formData.deliveryDate, name: 'Delivery Date' },
      { field: 'shippingFrom', value: formData.shippingFrom, name: 'Shipping From' },
      { field: 'shippingTo', value: formData.shippingTo, name: 'Shipping To' },
    ];
    
    const missingFields = requiredFields.filter(field => !field.value || field.value.trim() === '');
    
    if (missingFields.length > 0 || !formData.products || formData.products.length === 0) {
      const missingFieldNames = missingFields.map(f => f.name).join(', ');
      const productMessage = (!formData.products || formData.products.length === 0) ? 'Products' : '';
      const allMissing = [missingFieldNames, productMessage].filter(Boolean).join(', ');
      
      toast({
        title: "Required Fields Missing",
        description: `Please fill in: ${allMissing}`,
        variant: "destructive",
      });
      return;
    }

    // Check if products have required data
    const hasValidProducts = formData.products.every(product => 
      product.productName && product.productName.trim() !== '' &&
      product.lotNumber && product.lotNumber.trim() !== '' &&
      product.quantity > 0
    );
    
    if (!hasValidProducts) {
      toast({
        title: "Product Information Missing",
        description: "Please ensure all products have name, lot number, and quantity.",
        variant: "destructive",
      });
      return;
    }

    // Get form data for PDF generation
    console.log('Form data for MMS PDF generation:', formData);
    
    // Create a mock ticket object with required fields for PDF generation
    const ticketData = { 
      ...formData, 
      signatureData,
      // Ensure products are properly formatted for PDF generation
      products: JSON.stringify(formData.products),
      id: 0, // temporary ID for PDF generation
      ticketNumber: formData.customTicketName || `ADD-${Date.now()}`,
      createdAt: new Date().toISOString(),
      uploadedToDrive: false,
      driveFileId: null,
      status: "draft" as const,
    };
    
    console.log('Ticket data for MMS PDF generation:', ticketData);
    
    try {
      const pdfBlob = await generateTicketPDF(ticketData);
      const reader = new FileReader();
      
      reader.onload = async () => {
        const pdfData = reader.result as string;
        
        // If we don't have a saved ticket, create one first
        let ticketId = createTicketMutation.data?.id;
        
        if (!ticketId) {
          const ticketToSave = { 
            ...formData, 
            signatureData, 
            status: "draft" as const,
            // Keep products as JSON string for proper storage
            products: JSON.stringify(formData.products),
            // Use first product for backward compatibility fields
            quantity: formData.products[0]?.quantity || 1,
            productName: formData.products[0]?.productName || "",
            lotNumber: formData.products[0]?.lotNumber || "",
          };
          
          try {
            // Create ticket without triggering form reset by calling API directly
            const response = await fetch("/api/tickets", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify(ticketToSave),
            });
            
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const ticket = await response.json();
            ticketId = ticket.id;
            
            // Don't reset form after saving for MMS - keep the data intact
            console.log('Ticket saved for MMS, keeping form data intact');
          } catch (error) {
            toast({
              title: "Error",
              description: "Failed to save ticket before sending MMS. Please try again.",
              variant: "destructive",
            });
            return;
          }
        }

        mmsMutation.mutate({ 
          ticketId, 
          phoneNumber: mmsPhoneNumber.trim(), 
          pdfData 
        });
      };
      
      reader.readAsDataURL(pdfBlob);
    } catch (error) {
      toast({
        title: "PDF Generation Error",
        description: "Failed to generate PDF for MMS. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <>
      {/* Delivery Ticket Form */}
      <div className="mt-6 blackland-card rounded-lg shadow-lg overflow-hidden">
        <div className="bg-texas-blue px-4 py-3">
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
                      className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                      className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                      className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                      className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                <h3 className="text-sm font-medium texas-red font-bold">Products</h3>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => append({ quantity: 1, productName: "", packageType: "", lotNumber: "" })}
                  className="bg-texas-blue text-white hover:bg-texas-blue/90"
                >
                  <Plus size={16} className="mr-1" />
                  Add Product
                </Button>
              </div>

              {fields.map((field, index) => (
                <div key={field.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium texas-red font-bold">Product {index + 1}</span>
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
                              className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                              className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                              className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                              className="blackland-input w-full px-3 py-4 text-base placeholder-transparent"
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
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-start text-left blackland-input"
                        onClick={() => {
                          setShowFolderBrowser(!showFolderBrowser);
                          if (!showFolderBrowser) {
                            loadDriveFolders("root");
                          }
                        }}
                      >
                        <Folder className="mr-2 h-4 w-4" />
                        {field.value ? 
                          `Selected: ${folderPath.map(f => f.name).join(" > ")}` :
                          "Choose folder..."
                        }
                      </Button>
                      
                      {/* Folder Browser Modal */}
                      {showFolderBrowser && (
                        <Card className="blackland-card border border-gray-600">
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <CardTitle className="text-sm text-gray-300">Browse Folders</CardTitle>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setShowFolderBrowser(false)}
                              >
                                ✕
                              </Button>
                            </div>
                            
                            {/* Breadcrumb */}
                            <div className="flex items-center space-x-1 text-xs text-gray-400">
                              {folderPath.map((folder, index) => (
                                <span key={folder.id} className="flex items-center">
                                  {index > 0 && <ChevronRight className="h-3 w-3 mx-1" />}
                                  {folder.name}
                                </span>
                              ))}
                            </div>
                          </CardHeader>
                          
                          <CardContent className="space-y-2 max-h-64 overflow-y-auto">
                            {/* Back button */}
                            {folderPath.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start text-gray-400 hover:text-gray-200"
                                onClick={navigateBack}
                                disabled={loadingFolders}
                              >
                                <ChevronLeft className="mr-2 h-4 w-4" />
                                Back
                              </Button>
                            )}
                            
                            {/* Select current folder */}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-full justify-start bg-texas-blue/20 border-dragon-green text-dragon-green hover:bg-texas-blue/30"
                              onClick={selectCurrentFolder}
                            >
                              <Folder className="mr-2 h-4 w-4" />
                              Select "{folderPath[folderPath.length - 1].name}"
                            </Button>
                            
                            {/* Folder list */}
                            {loadingFolders ? (
                              <div className="text-center py-4 text-gray-400">Loading folders...</div>
                            ) : (
                              <>
                                {/* My Folders Section */}
                                {driveFolders.some(f => !f.isShared) && (
                                  <>
                                    <div className="text-xs font-medium text-gray-400 px-2 py-1">My Folders</div>
                                    {driveFolders.filter(f => !f.isShared).map((folder) => (
                                      <Button
                                        key={folder.id}
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="w-full justify-start text-gray-300 hover:text-gray-100"
                                        onClick={() => navigateToFolder(folder.id, folder.name)}
                                      >
                                        <Folder className="mr-2 h-4 w-4" />
                                        {folder.name}
                                        {folder.hasSubfolders && <ChevronRight className="ml-auto h-4 w-4" />}
                                      </Button>
                                    ))}
                                  </>
                                )}
                                
                                {/* Shared Folders Section */}
                                {driveFolders.some(f => f.isShared) && (
                                  <>
                                    <div className="text-xs font-medium text-gray-400 px-2 py-1 mt-2">Shared with Me</div>
                                    {driveFolders.filter(f => f.isShared).map((folder) => (
                                      <Button
                                        key={folder.id}
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="w-full justify-start text-gray-300 hover:text-gray-100"
                                        onClick={() => navigateToFolder(folder.id, folder.name)}
                                      >
                                        <Folder className="mr-2 h-4 w-4 text-blue-400" />
                                        {folder.name.replace(' (shared)', '')}
                                        {folder.hasSubfolders && <ChevronRight className="ml-auto h-4 w-4" />}
                                      </Button>
                                    ))}
                                  </>
                                )}
                              </>
                            )}
                            
                            {!loadingFolders && driveFolders.length === 0 && (
                              <div className="text-center py-4 text-gray-400">No folders found</div>
                            )}
                          </CardContent>
                        </Card>
                      )}
                    </div>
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
                      className="blackland-input w-full px-3 py-4 text-base resize-none placeholder-transparent"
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
        <div className="mt-6 blackland-card rounded-lg p-4">
          <div className="text-center space-y-2">
            <p className="text-gray-400 text-sm mb-3">
              Sign in to Google Drive to enable automatic ticket uploads
            </p>
            <Button 
              type="button" 
              className="w-full bg-texas-blue text-white hover:bg-texas-blue/90"
              onClick={handleGoogleSignIn}
            >
              <LogIn className="mr-2" size={16} />
              Sign in to Google Drive
            </Button>
          </div>
        </div>
      )}

      {/* Google Drive Signed In Section */}
      {isGoogleSignedIn && (
        <div className="mt-6 blackland-card rounded-lg p-4">
          <div className="text-center space-y-2">
            <p className="text-gray-400 text-sm mb-3">
              ✓ Connected to Google Drive
            </p>
            <Button
              type="button"
              onClick={() => {
                signOutGoogleDrive();
                setIsGoogleSignedIn(false);
                setDriveFolders([]);
                setShowFolderBrowser(false);
                toast({
                  title: "Signed Out",
                  description: "Successfully signed out of Google Drive",
                });
              }}
              variant="outline"
              size="sm"
              className="w-full text-gray-400 border-gray-600 hover:bg-gray-700"
            >
              <LogOut className="mr-2 h-3 w-3" />
              Sign Out of Google Drive
            </Button>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-6 space-y-3">
        <Button 
          type="button" 
          className="btn-blackland-primary w-full px-6 py-4 text-lg"
          onClick={handlePreview}
        >
          <Eye className="mr-2" size={20} />
          Preview Ticket
        </Button>
        
        <div className="grid grid-cols-2 gap-2 mb-2">
          <Button 
            type="button" 
            className="bg-white hover:bg-gray-100 text-blue-800 border border-blue-800 px-3 py-3 text-sm font-medium"
            onClick={handleSaveDraft}
            disabled={createTicketMutation.isPending}
          >
            <Save className="mr-1" size={14} />
            {createTicketMutation.isPending ? "Saving..." : "Save Draft"}
          </Button>
          
          <Button 
            type="button" 
            className={`px-3 py-3 text-sm font-medium ${isGoogleSignedIn ? 'bg-texas-blue hover:bg-texas-blue/90 text-white' : 'bg-gray-500 hover:bg-gray-600 text-white cursor-not-allowed'}`}
            onClick={handleUploadToDrive}
            disabled={uploadMutation.isPending || !isGoogleSignedIn}
          >
            <CloudUpload className="mr-1" size={14} />
            {uploadMutation.isPending ? "Uploading..." : isGoogleSignedIn ? "Upload" : "Drive Required"}
          </Button>
        </div>

        <Button 
          type="button" 
          className="bg-texas-red hover:bg-texas-red/90 text-white px-3 py-3 text-sm w-full font-medium"
          onClick={() => setShowMMSDialog(true)}
        >
          <CloudUpload className="mr-1" size={14} />
          Send PDF via MMS
        </Button>
      </div>



      {/* MMS Dialog */}
      {showMMSDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white border-2 border-texas-blue rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-bold text-texas-blue mb-4">Send PDF via MMS</h3>
            
            <div className="space-y-4">
              <div className="bg-blue-50 border border-texas-blue rounded-lg p-3 mb-4">
                <p className="text-texas-blue text-sm">
                  📱 MMS sends the complete PDF ticket as an attachment that customers can view and save on their phone.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Phone Number
                </label>
                <Input
                  type="tel"
                  placeholder="(234) 567-8901 or 2345678901"
                  value={mmsPhoneNumber}
                  onChange={(e) => setMmsPhoneNumber(e.target.value)}
                  className="w-full border-gray-300 focus:border-texas-blue focus:ring-texas-blue"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Enter any US phone number format - country code will be added automatically
                </p>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 border-gray-300 text-gray-700 hover:bg-gray-50"
                  onClick={() => {
                    setShowMMSDialog(false);
                    setMmsPhoneNumber("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="flex-1 bg-texas-red hover:bg-texas-red/90 text-white"
                  onClick={handleSendMMS}
                  disabled={mmsMutation.isPending || !mmsPhoneNumber.trim()}
                >
                  <CloudUpload className="mr-2" size={16} />
                  {mmsMutation.isPending ? "Sending..." : "Send PDF"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
