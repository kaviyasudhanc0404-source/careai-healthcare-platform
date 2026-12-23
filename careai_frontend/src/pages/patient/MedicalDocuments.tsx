import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { apiFetch } from '@/lib/api';
import { analyzeDocument, ExtractedMedicalData, OCRProgress } from '@/services/ocrService';
import PatientSidebar from '@/components/patient/PatientSidebar';
import NotificationDropdown from '@/components/NotificationDropdown';
import {
  FileText,
  Upload,
  Loader2,
  CheckCircle,
  AlertCircle,
  X,
  FileImage,
  Calendar,
  Pill,
  Activity,
  AlertTriangle,
  Trash2,
  Eye,
  Search,
  Filter,
  FileCheck,
  ClipboardList,
  Microscope,
  ChevronDown,
  ChevronUp,
  Info,
  Plus,
  Edit,
  Save,
  MoreVertical,
  Paperclip,
  ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface UploadedDocument {
  _id: string;
  documentType: string;
  uploadDate: string;
  extractedData: ExtractedMedicalData;
  fileName: string;
  fileSize?: number;
  notes?: string;
  mimeType?: string;
  hasFile?: boolean;
}

type DocumentTypeFilter = 'all' | 'medical_report' | 'prescription' | 'lab_result' | 'diagnosis' | 'other';
type SortOption = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc' | 'type';

const documentTypeIcons: Record<string, React.ReactNode> = {
  medical_report: <FileCheck className="h-5 w-5" />,
  prescription: <Pill className="h-5 w-5" />,
  lab_result: <Microscope className="h-5 w-5" />,
  diagnosis: <ClipboardList className="h-5 w-5" />,
  other: <FileText className="h-5 w-5" />
};

const documentTypeColors: Record<string, string> = {
  medical_report: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  prescription: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  lab_result: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  diagnosis: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
  other: 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300'
};

const MedicalDocuments: React.FC = () => {
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [filteredDocuments, setFilteredDocuments] = useState<UploadedDocument[]>([]);
  const [uploading, setUploading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OCRProgress | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedMedicalData | null>(null);
  const [documentType, setDocumentType] = useState<string>('medical_report');
  const [documentNotes, setDocumentNotes] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<DocumentTypeFilter>('all');
  const [sortOption, setSortOption] = useState<SortOption>('date-desc');
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);
  const [selectedDocForView, setSelectedDocForView] = useState<UploadedDocument | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  useEffect(() => {
    fetchDocuments();
  }, []);

  useEffect(() => {
    filterAndSortDocuments();
  }, [documents, searchQuery, filterType, sortOption]);

  const filterAndSortDocuments = () => {
    let filtered = [...documents];

    // Apply filter by type
    if (filterType !== 'all') {
      filtered = filtered.filter(doc => doc.documentType === filterType);
    }

    // Apply search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(doc =>
        doc.fileName.toLowerCase().includes(query) ||
        doc.documentType.toLowerCase().includes(query) ||
        doc.extractedData.diagnoses.some(d => d.toLowerCase().includes(query)) ||
        doc.extractedData.medications.some(m => m.toLowerCase().includes(query)) ||
        doc.notes?.toLowerCase().includes(query)
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortOption) {
        case 'date-desc':
          return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime();
        case 'date-asc':
          return new Date(a.uploadDate).getTime() - new Date(b.uploadDate).getTime();
        case 'name-asc':
          return a.fileName.localeCompare(b.fileName);
        case 'name-desc':
          return b.fileName.localeCompare(a.fileName);
        case 'type':
          return a.documentType.localeCompare(b.documentType);
        default:
          return 0;
      }
    });

    setFilteredDocuments(filtered);
  };

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const response = await apiFetch<{ documents: UploadedDocument[] }>('/api/medical-documents/list');
      setDocuments(response.documents || []);
    } catch (error) {
      console.error('Error fetching documents:', error);
      toast.error('Error', { description: 'Failed to load documents' });
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Invalid File Type', { description: 'Please upload a JPG, PNG, or WebP image' });
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File Too Large', { description: 'Please upload an image smaller than 10MB' });
      return;
    }

    setSelectedFile(file);
    setExtractedData(null);
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => setFilePreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  // Drag and drop handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;

    try {
      setUploading(true);
      setOcrProgress({ status: 'Starting OCR...', progress: 0 });

      const data = await analyzeDocument(selectedFile, (progress) => {
        setOcrProgress(progress);
      });

      setExtractedData(data);
      toast.success('Analysis Complete', { description: 'Document has been successfully analyzed' });
    } catch (error) {
      console.error('OCR Error:', error);
      toast.error('Analysis Failed', { description: 'Failed to analyze document. Please try again.' });
    } finally {
      setUploading(false);
      setOcrProgress(null);
    }
  };

  const handleSaveDocument = async () => {
    if (!extractedData || !selectedFile) return;

    try {
      setUploading(true);
      
      // Send the original file (stored privately in Backblaze) + the extracted data
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('documentType', documentType);
      formData.append('extractedData', JSON.stringify(extractedData));
      formData.append('fileName', selectedFile.name);
      formData.append('notes', documentNotes);

      await apiFetch('/api/medical-documents/upload', {
        method: 'POST',
        body: formData
      });

      toast.success('Document Saved', { description: 'Your medical document has been saved to your profile and added to the AI knowledge base.' });

      // Reset form
      setSelectedFile(null);
      setFilePreview(null);
      setExtractedData(null);
      setDocumentType('medical_report');
      setDocumentNotes('');
      
      // Refresh documents list
      await fetchDocuments();
    } catch (error) {
      console.error('Save Error:', error);
      toast.error('Save Failed', { description: 'Failed to save document. Please try again.' });
    } finally {
      setUploading(false);
    }
  };

  const handleCancelUpload = () => {
    setSelectedFile(null);
    setFilePreview(null);
    setExtractedData(null);
    setDocumentNotes('');
    setOcrProgress(null);
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'N/A';
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const getDocumentStats = () => {
    const stats = {
      total: documents.length,
      medical_report: documents.filter(d => d.documentType === 'medical_report').length,
      prescription: documents.filter(d => d.documentType === 'prescription').length,
      lab_result: documents.filter(d => d.documentType === 'lab_result').length,
      diagnosis: documents.filter(d => d.documentType === 'diagnosis').length,
      other: documents.filter(d => d.documentType === 'other').length,
      totalSize: documents.reduce((sum, doc) => sum + (doc.fileSize || 0), 0)
    };
    return stats;
  };

  const stats = getDocumentStats();

  // Opens the original file through a short-lived secure link (private Backblaze bucket)
  const handleViewOriginal = async (docId: string) => {
    // Open the tab first so pop-up blockers allow it, then point it at the signed link
    const tab = window.open('', '_blank');
    try {
      const { url } = await apiFetch<{ url: string }>(`/api/medical-documents/${docId}/file`);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener');
      }
    } catch (error) {
      tab?.close();
      toast.error('File not available', { description: error instanceof Error ? error.message : 'Could not open the original file' });
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;

    try {
      await apiFetch(`/api/medical-documents/${docId}`, {
        method: 'DELETE'
      });

      toast.success('Document Deleted', { description: 'Document has been removed from your records' });

      await fetchDocuments();
    } catch (error) {
      console.error('Delete Error:', error);
      toast.error('Delete Failed', { description: 'Failed to delete document' });
    }
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-teal-50/20">
      <PatientSidebar />
      
      <div className="flex-1 md:ml-64">
        {/* Top Header Bar */}
        <motion.header
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-slate-200/60 shadow-sm"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-teal-500 to-blue-600 rounded-xl">
                  <FileText className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-blue-600 bg-clip-text text-transparent">
                    Medical Documents
                  </h1>
                  <p className="text-sm text-slate-600">Upload and manage your medical records</p>
                </div>
              </div>
              <NotificationDropdown />
            </div>
          </div>
        </motion.header>

        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6"
          >
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100/50 border-blue-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-blue-600 mb-1">Total Documents</p>
                    <p className="text-2xl font-bold text-blue-700">{stats.total}</p>
                  </div>
                  <FileText className="h-8 w-8 text-blue-400" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-50 to-green-100/50 border-green-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-green-600 mb-1">Lab Results</p>
                    <p className="text-2xl font-bold text-green-700">{stats.lab_result}</p>
                  </div>
                  <Microscope className="h-8 w-8 text-green-400" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-50 to-purple-100/50 border-purple-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-purple-600 mb-1">Prescriptions</p>
                    <p className="text-2xl font-bold text-purple-700">{stats.prescription}</p>
                  </div>
                  <Pill className="h-8 w-8 text-purple-400" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-orange-50 to-orange-100/50 border-orange-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-orange-600 mb-1">Reports</p>
                    <p className="text-2xl font-bold text-orange-700">{stats.medical_report}</p>
                  </div>
                  <FileCheck className="h-8 w-8 text-orange-400" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-slate-50 to-slate-100/50 border-slate-200">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-600 mb-1">Total Size</p>
                    <p className="text-2xl font-bold text-slate-700">{formatFileSize(stats.totalSize)}</p>
                  </div>
                  <Activity className="h-8 w-8 text-slate-400" />
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <Tabs defaultValue="upload" className="space-y-6">
            <TabsList className="grid w-full grid-cols-2 max-w-md bg-white border shadow-sm">
              <TabsTrigger value="upload" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
                <Upload className="h-4 w-4 mr-2" />
                Upload Document
              </TabsTrigger>
              <TabsTrigger value="history" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
                <FileText className="h-4 w-4 mr-2" />
                My Documents ({documents.length})
              </TabsTrigger>
            </TabsList>

            {/* Upload Tab */}
            <TabsContent value="upload" className="space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="border-2 shadow-lg">
                  <CardHeader className="bg-gradient-to-r from-teal-50 to-blue-50 border-b">
                    <CardTitle className="flex items-center gap-2 text-xl">
                      <div className="p-2 bg-gradient-to-br from-teal-500 to-blue-600 rounded-lg">
                        <Upload className="h-5 w-5 text-white" />
                      </div>
                      Upload Medical Document
                    </CardTitle>
                    <CardDescription>
                      Upload your medical records for AI-powered analysis and secure storage
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6 pt-6">
                    {!selectedFile ? (
                      <>
                        {/* Document Type Selection */}
                        <div className="space-y-2">
                          <Label htmlFor="doc-type" className="text-sm font-semibold flex items-center gap-2">
                            <ClipboardList className="h-4 w-4" />
                            Document Type
                          </Label>
                          <Select value={documentType} onValueChange={setDocumentType} disabled={uploading}>
                            <SelectTrigger id="doc-type" className="w-full">
                              <SelectValue placeholder="Select document type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="medical_report">
                                <div className="flex items-center gap-2">
                                  <FileCheck className="h-4 w-4" />
                                  Medical Report
                                </div>
                              </SelectItem>
                              <SelectItem value="prescription">
                                <div className="flex items-center gap-2">
                                  <Pill className="h-4 w-4" />
                                  Prescription
                                </div>
                              </SelectItem>
                              <SelectItem value="lab_result">
                                <div className="flex items-center gap-2">
                                  <Microscope className="h-4 w-4" />
                                  Lab Result
                                </div>
                              </SelectItem>
                              <SelectItem value="diagnosis">
                                <div className="flex items-center gap-2">
                                  <ClipboardList className="h-4 w-4" />
                                  Diagnosis Report
                                </div>
                              </SelectItem>
                              <SelectItem value="other">
                                <div className="flex items-center gap-2">
                                  <FileText className="h-4 w-4" />
                                  Other
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* File Upload Drop Zone */}
                        <div
                          className={`relative border-2 border-dashed rounded-xl p-8 sm:p-12 text-center transition-all ${
                            isDragging
                              ? 'border-teal-500 bg-teal-50 scale-[1.02]'
                              : 'border-slate-300 hover:border-teal-400 hover:bg-slate-50'
                          }`}
                          onDragEnter={handleDragEnter}
                          onDragLeave={handleDragLeave}
                          onDragOver={handleDragOver}
                          onDrop={handleDrop}
                        >
                          <input
                            ref={fileInputRef}
                            type="file"
                            id="file-upload"
                            accept="image/*"
                            onChange={handleFileSelect}
                            className="hidden"
                            disabled={uploading}
                          />
                          <label
                            htmlFor="file-upload"
                            className="cursor-pointer flex flex-col items-center"
                          >
                            <motion.div
                              animate={isDragging ? { scale: 1.1 } : { scale: 1 }}
                              className="mb-4"
                            >
                              <div className="relative">
                                <div className="absolute inset-0 bg-gradient-to-r from-teal-400 to-blue-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                                <div className="relative p-4 bg-gradient-to-br from-teal-100 to-blue-100 rounded-full">
                                  <FileImage className="h-12 w-12 text-teal-600" />
                                </div>
                              </div>
                            </motion.div>
                            <h3 className="text-lg font-semibold text-slate-700 mb-2">
                              {isDragging ? 'Drop your file here' : 'Upload Medical Document'}
                            </h3>
                            <p className="text-sm text-slate-500 mb-4">
                              Click to browse or drag and drop your file
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
                              <Badge variant="outline" className="bg-white">PNG</Badge>
                              <Badge variant="outline" className="bg-white">JPG</Badge>
                              <Badge variant="outline" className="bg-white">JPEG</Badge>
                              <Badge variant="outline" className="bg-white">WebP</Badge>
                              <span className="text-slate-400">• Max 10MB</span>
                            </div>
                          </label>
                        </div>

                        {/* Info Box */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <div className="flex gap-3">
                            <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-blue-700 space-y-1">
                              <p className="font-medium">AI-Powered Analysis</p>
                              <p className="text-blue-600">
                                Our AI will automatically extract diagnoses, medications, lab results, and allergies from your document.
                                This information will be securely stored and used to personalize your health insights.
                              </p>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        {/* File Preview & Analysis */}
                        <div className="space-y-4">
                          {/* File Info Card */}
                          <Card className="bg-slate-50 border-slate-200">
                            <CardContent className="p-4">
                              <div className="flex items-start gap-4">
                                {filePreview && (
                                  <div className="flex-shrink-0">
                                    <img
                                      src={filePreview}
                                      alt="Preview"
                                      className="w-20 h-20 object-cover rounded-lg border-2 border-white shadow-md"
                                    />
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1 min-w-0">
                                      <h3 className="font-semibold text-slate-700 truncate">{selectedFile.name}</h3>
                                      <div className="flex flex-wrap items-center gap-2 mt-1">
                                        <Badge variant="secondary" className={documentTypeColors[documentType]}>
                                          {documentTypeIcons[documentType]}
                                          <span className="ml-1">{documentType.replace('_', ' ')}</span>
                                        </Badge>
                                        <span className="text-xs text-slate-500">
                                          {formatFileSize(selectedFile.size)}
                                        </span>
                                      </div>
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={handleCancelUpload}
                                      disabled={uploading}
                                      className="flex-shrink-0"
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>

                          {/* Optional Notes */}
                          {!extractedData && (
                            <div className="space-y-2">
                              <Label htmlFor="notes" className="text-sm font-semibold flex items-center gap-2">
                                <Edit className="h-4 w-4" />
                                Notes (Optional)
                              </Label>
                              <textarea
                                id="notes"
                                value={documentNotes}
                                onChange={(e) => setDocumentNotes(e.target.value)}
                                placeholder="Add any notes about this document..."
                                className="w-full p-3 border rounded-lg bg-white resize-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                                rows={3}
                                disabled={uploading}
                              />
                            </div>
                          )}

                          {/* Analyze Button */}
                          {!extractedData && (
                            <Button
                              onClick={handleAnalyze}
                              disabled={uploading}
                              className="w-full bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700 text-white font-semibold py-6 text-lg shadow-lg"
                              size="lg"
                            >
                              {uploading ? (
                                <>
                                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                  Analyzing Document...
                                </>
                              ) : (
                                <>
                                  <Activity className="mr-2 h-5 w-5" />
                                  Analyze Document with AI
                                </>
                              )}
                            </Button>
                          )}

                          {/* Progress */}
                          {ocrProgress && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="space-y-3 bg-gradient-to-r from-teal-50 to-blue-50 p-4 rounded-lg border border-teal-200"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                                  <span className="text-sm font-medium text-teal-700">{ocrProgress.status}</span>
                                </div>
                                <span className="text-sm font-bold text-teal-600">
                                  {Math.round(ocrProgress.progress * 100)}%
                                </span>
                              </div>
                              <Progress value={ocrProgress.progress * 100} className="h-2" />
                            </motion.div>
                          )}

                          {/* Extracted Data Preview */}
                          {extractedData && (
                            <motion.div
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="space-y-4"
                            >
                              {/* Success Header */}
                              <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg">
                                <div className="p-2 bg-green-500 rounded-full">
                                  <CheckCircle className="h-5 w-5 text-white" />
                                </div>
                                <div>
                                  <h3 className="font-semibold text-green-800">Analysis Complete!</h3>
                                  <p className="text-sm text-green-600">Medical information extracted successfully</p>
                                </div>
                              </div>

                              {/* Extracted Data Cards */}
                              <div className="grid gap-4">
                                {/* Diagnoses */}
                                {extractedData.diagnoses.length > 0 && (
                                  <Card className="border-l-4 border-l-red-400 shadow-sm">
                                    <CardContent className="p-4">
                                      <h4 className="font-semibold mb-3 flex items-center gap-2 text-red-700">
                                        <AlertCircle className="h-5 w-5" />
                                        Diagnoses ({extractedData.diagnoses.length})
                                      </h4>
                                      <div className="flex flex-wrap gap-2">
                                        {extractedData.diagnoses.map((diagnosis, idx) => (
                                          <Badge key={idx} className="bg-red-100 text-red-700 hover:bg-red-200 border-red-300">
                                            {diagnosis}
                                          </Badge>
                                        ))}
                                      </div>
                                    </CardContent>
                                  </Card>
                                )}

                                {/* Medications */}
                                {extractedData.medications.length > 0 && (
                                  <Card className="border-l-4 border-l-purple-400 shadow-sm">
                                    <CardContent className="p-4">
                                      <h4 className="font-semibold mb-3 flex items-center gap-2 text-purple-700">
                                        <Pill className="h-5 w-5" />
                                        Medications ({extractedData.medications.length})
                                      </h4>
                                      <div className="flex flex-wrap gap-2">
                                        {extractedData.medications.map((med, idx) => (
                                          <Badge key={idx} className="bg-purple-100 text-purple-700 hover:bg-purple-200 border-purple-300">
                                            {med}
                                          </Badge>
                                        ))}
                                      </div>
                                    </CardContent>
                                  </Card>
                                )}

                                {/* Lab Results */}
                                {extractedData.labResults.length > 0 && (
                                  <Card className="border-l-4 border-l-green-400 shadow-sm">
                                    <CardContent className="p-4">
                                      <h4 className="font-semibold mb-3 flex items-center gap-2 text-green-700">
                                        <Activity className="h-5 w-5" />
                                        Lab Results ({extractedData.labResults.length})
                                      </h4>
                                      <div className="space-y-2">
                                        {extractedData.labResults.map((result, idx) => {
                                          const resultObj = result as any;
                                          return (
                                            <div key={idx} className="p-3 bg-green-50 rounded-lg border border-green-200">
                                              <p className="text-sm text-green-800 font-medium">
                                                {typeof resultObj === 'object' && resultObj
                                                  ? `${resultObj.test}: ${resultObj.result}`
                                                  : String(result)}
                                              </p>
                                              {typeof resultObj === 'object' && resultObj?.referenceRange && (
                                                <p className="text-xs text-green-600 mt-1">
                                                  Reference: {resultObj.referenceRange}
                                                </p>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </CardContent>
                                  </Card>
                                )}

                                {/* Allergies */}
                                {extractedData.allergies.length > 0 && (
                                  <Card className="border-l-4 border-l-orange-400 shadow-sm">
                                    <CardContent className="p-4">
                                      <h4 className="font-semibold mb-3 flex items-center gap-2 text-orange-700">
                                        <AlertTriangle className="h-5 w-5" />
                                        Allergies ({extractedData.allergies.length})
                                      </h4>
                                      <div className="flex flex-wrap gap-2">
                                        {extractedData.allergies.map((allergy, idx) => (
                                          <Badge key={idx} className="bg-orange-100 text-orange-700 hover:bg-orange-200 border-orange-300">
                                            ⚠️ {allergy}
                                          </Badge>
                                        ))}
                                      </div>
                                    </CardContent>
                                  </Card>
                                )}
                              </div>

                              {/* Action Buttons */}
                              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                                <Button
                                  onClick={handleSaveDocument}
                                  disabled={uploading}
                                  className="flex-1 bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700 text-white font-semibold py-6 shadow-lg"
                                  size="lg"
                                >
                                  {uploading ? (
                                    <>
                                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                      Saving...
                                    </>
                                  ) : (
                                    <>
                                      <Save className="mr-2 h-5 w-5" />
                                      Save to Profile & AI Knowledge
                                    </>
                                  )}
                                </Button>
                                <Button
                                  onClick={handleCancelUpload}
                                  variant="outline"
                                  disabled={uploading}
                                  size="lg"
                                  className="sm:w-auto py-6"
                                >
                                  <X className="mr-2 h-4 w-4" />
                                  Cancel
                                </Button>
                              </div>
                            </motion.div>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>

            {/* History Tab */}
            <TabsContent value="history" className="space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                {/* Search and Filter Bar */}
                <Card className="border shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex flex-col lg:flex-row gap-4">
                      {/* Search */}
                      <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          placeholder="Search documents, diagnoses, medications..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>

                      {/* Filter by Type */}
                      <div className="flex gap-2">
                        <Select value={filterType} onValueChange={(value) => setFilterType(value as DocumentTypeFilter)}>
                          <SelectTrigger className="w-[180px]">
                            <Filter className="h-4 w-4 mr-2" />
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Types</SelectItem>
                            <SelectItem value="medical_report">Medical Reports</SelectItem>
                            <SelectItem value="prescription">Prescriptions</SelectItem>
                            <SelectItem value="lab_result">Lab Results</SelectItem>
                            <SelectItem value="diagnosis">Diagnoses</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>

                        {/* Sort */}
                        <Select value={sortOption} onValueChange={(value) => setSortOption(value as SortOption)}>
                          <SelectTrigger className="w-[160px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="date-desc">Newest First</SelectItem>
                            <SelectItem value="date-asc">Oldest First</SelectItem>
                            <SelectItem value="name-asc">Name A-Z</SelectItem>
                            <SelectItem value="name-desc">Name Z-A</SelectItem>
                            <SelectItem value="type">Type</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Active Filters Display */}
                    {(searchQuery || filterType !== 'all') && (
                      <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t">
                        <span className="text-sm text-slate-600">Active filters:</span>
                        {searchQuery && (
                          <Badge variant="secondary" className="gap-1">
                            Search: {searchQuery}
                            <X
                              className="h-3 w-3 cursor-pointer"
                              onClick={() => setSearchQuery('')}
                            />
                          </Badge>
                        )}
                        {filterType !== 'all' && (
                          <Badge variant="secondary" className="gap-1">
                            Type: {filterType.replace('_', ' ')}
                            <X
                              className="h-3 w-3 cursor-pointer"
                              onClick={() => setFilterType('all')}
                            />
                          </Badge>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Documents List */}
                {loading ? (
                  <div className="flex flex-col items-center justify-center py-16">
                    <Loader2 className="h-12 w-12 animate-spin text-teal-500 mb-4" />
                    <p className="text-slate-600">Loading your documents...</p>
                  </div>
                ) : filteredDocuments.length === 0 ? (
                  <Card>
                    <CardContent className="py-16 text-center">
                      <div className="relative inline-block mb-6">
                        <div className="absolute inset-0 bg-gradient-to-r from-teal-400 to-blue-500 rounded-full blur-2xl opacity-20 animate-pulse"></div>
                        <div className="relative p-6 bg-gradient-to-br from-slate-100 to-slate-200 rounded-full">
                          <FileText className="h-16 w-16 text-slate-400" />
                        </div>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-700 mb-2">
                        {searchQuery || filterType !== 'all' ? 'No documents found' : 'No documents yet'}
                      </h3>
                      <p className="text-slate-500 mb-6">
                        {searchQuery || filterType !== 'all'
                          ? 'Try adjusting your search or filters'
                          : 'Upload your first medical document to get started'}
                      </p>
                      {!(searchQuery || filterType !== 'all') && (
                        <Button
                          onClick={() => document.querySelector<HTMLElement>('[data-value="upload"]')?.click()}
                          className="bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700"
                        >
                          <Plus className="mr-2 h-4 w-4" />
                          Upload Document
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4">
                    <AnimatePresence mode="popLayout">
                      {filteredDocuments.map((doc, index) => (
                        <motion.div
                          key={doc._id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ delay: index * 0.05 }}
                          layout
                        >
                          <Card className="group hover:shadow-lg transition-all duration-300 border-l-4" style={{
                            borderLeftColor: documentTypeColors[doc.documentType].includes('blue') ? '#3b82f6' :
                                           documentTypeColors[doc.documentType].includes('green') ? '#10b981' :
                                           documentTypeColors[doc.documentType].includes('purple') ? '#8b5cf6' :
                                           documentTypeColors[doc.documentType].includes('orange') ? '#f97316' : '#6b7280'
                          }}>
                            <CardHeader className="pb-3">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <div className={`p-2.5 rounded-lg ${documentTypeColors[doc.documentType]}`}>
                                    {documentTypeIcons[doc.documentType]}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <CardTitle className="text-lg mb-1 truncate">{doc.fileName}</CardTitle>
                                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                                      <div className="flex items-center gap-1">
                                        <Calendar className="h-3.5 w-3.5" />
                                        <span>{formatDate(doc.uploadDate)}</span>
                                      </div>
                                      {doc.fileSize && (
                                        <>
                                          <span>•</span>
                                          <span>{formatFileSize(doc.fileSize)}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <Badge className={documentTypeColors[doc.documentType]}>
                                    {doc.documentType.replace('_', ' ')}
                                  </Badge>
                                  
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                        <MoreVertical className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem onClick={() => setSelectedDocForView(doc)}>
                                        <Eye className="mr-2 h-4 w-4" />
                                        View Details
                                      </DropdownMenuItem>
                                      {doc.hasFile && (
                                        <DropdownMenuItem onClick={() => handleViewOriginal(doc._id)}>
                                          <ExternalLink className="mr-2 h-4 w-4" />
                                          View Original File
                                        </DropdownMenuItem>
                                      )}
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onClick={() => handleDeleteDocument(doc._id)}
                                        className="text-red-600 focus:text-red-600"
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Delete
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </div>
                            </CardHeader>

                            <CardContent className="space-y-3">
                              {/* Quick Summary */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {doc.extractedData.diagnoses.length > 0 && (
                                  <div className="flex items-center gap-2 text-sm">
                                    <AlertCircle className="h-4 w-4 text-red-500" />
                                    <span className="text-slate-600">
                                      {doc.extractedData.diagnoses.length} diagnosis{doc.extractedData.diagnoses.length !== 1 ? 'es' : ''}
                                    </span>
                                  </div>
                                )}
                                {doc.extractedData.medications.length > 0 && (
                                  <div className="flex items-center gap-2 text-sm">
                                    <Pill className="h-4 w-4 text-purple-500" />
                                    <span className="text-slate-600">
                                      {doc.extractedData.medications.length} medication{doc.extractedData.medications.length !== 1 ? 's' : ''}
                                    </span>
                                  </div>
                                )}
                                {doc.extractedData.labResults.length > 0 && (
                                  <div className="flex items-center gap-2 text-sm">
                                    <Activity className="h-4 w-4 text-green-500" />
                                    <span className="text-slate-600">
                                      {doc.extractedData.labResults.length} lab result{doc.extractedData.labResults.length !== 1 ? 's' : ''}
                                    </span>
                                  </div>
                                )}
                                {doc.extractedData.allergies.length > 0 && (
                                  <div className="flex items-center gap-2 text-sm">
                                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                                    <span className="text-slate-600">
                                      {doc.extractedData.allergies.length} allergy{doc.extractedData.allergies.length !== 1 ? 'ies' : 'y'}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* Expandable Details */}
                              <AnimatePresence>
                                {expandedDoc === doc._id && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="space-y-3 pt-3 border-t overflow-hidden"
                                  >
                                    {doc.extractedData.diagnoses.length > 0 && (
                                      <div>
                                        <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                                          <AlertCircle className="h-3.5 w-3.5" />
                                          Diagnoses:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {doc.extractedData.diagnoses.map((d, i) => (
                                            <Badge key={i} variant="outline" className="text-xs">{d}</Badge>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {doc.extractedData.medications.length > 0 && (
                                      <div>
                                        <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                                          <Pill className="h-3.5 w-3.5" />
                                          Medications:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {doc.extractedData.medications.map((m, i) => (
                                            <Badge key={i} variant="outline" className="text-xs">{m}</Badge>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {doc.extractedData.labResults.length > 0 && (
                                      <div>
                                        <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                                          <Activity className="h-3.5 w-3.5" />
                                          Lab Results:
                                        </span>
                                        <div className="space-y-1">
                                          {doc.extractedData.labResults.map((result, i) => {
                                            const resultObj = result as any;
                                            return (
                                              <div key={i} className="text-sm text-slate-600 bg-slate-50 rounded px-2 py-1">
                                                {typeof resultObj === 'object' && resultObj
                                                  ? `${resultObj.test}: ${resultObj.result}${resultObj.referenceRange ? ` (${resultObj.referenceRange})` : ''}`
                                                  : String(result || '')}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}

                                    {doc.extractedData.allergies.length > 0 && (
                                      <div>
                                        <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                                          <AlertTriangle className="h-3.5 w-3.5" />
                                          Allergies:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {doc.extractedData.allergies.map((a, i) => (
                                            <Badge key={i} variant="outline" className="text-xs text-orange-600 border-orange-300">
                                              ⚠️ {a}
                                            </Badge>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {doc.notes && (
                                      <div>
                                        <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5 mb-2">
                                          <Paperclip className="h-3.5 w-3.5" />
                                          Notes:
                                        </span>
                                        <p className="text-sm text-slate-600 bg-slate-50 rounded p-2">{doc.notes}</p>
                                      </div>
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              {/* Toggle Details Button */}
                              {(doc.extractedData.diagnoses.length > 0 ||
                                doc.extractedData.medications.length > 0 ||
                                doc.extractedData.labResults.length > 0 ||
                                doc.extractedData.allergies.length > 0) && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setExpandedDoc(expandedDoc === doc._id ? null : doc._id)}
                                  className="w-full mt-2 text-teal-600 hover:text-teal-700 hover:bg-teal-50"
                                >
                                  {expandedDoc === doc._id ? (
                                    <>
                                      <ChevronUp className="mr-2 h-4 w-4" />
                                      Show Less
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="mr-2 h-4 w-4" />
                                      Show More Details
                                    </>
                                  )}
                                </Button>
                              )}
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </motion.div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Document Detail Modal */}
      <Dialog open={!!selectedDocForView} onOpenChange={() => setSelectedDocForView(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedDocForView && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {documentTypeIcons[selectedDocForView.documentType]}
                  {selectedDocForView.fileName}
                </DialogTitle>
                <DialogDescription>
                  Uploaded {formatDate(selectedDocForView.uploadDate)} • {formatFileSize(selectedDocForView.fileSize)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 mt-4">
                <div className="flex items-center gap-2">
                  <Badge className={documentTypeColors[selectedDocForView.documentType]}>
                    {selectedDocForView.documentType.replace('_', ' ')}
                  </Badge>
                </div>

                {selectedDocForView.extractedData.diagnoses.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      Diagnoses
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedDocForView.extractedData.diagnoses.map((d, i) => (
                        <Badge key={i} variant="outline">{d}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {selectedDocForView.extractedData.medications.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
                      <Pill className="h-4 w-4 text-purple-500" />
                      Medications
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedDocForView.extractedData.medications.map((m, i) => (
                        <Badge key={i} variant="outline">{m}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {selectedDocForView.extractedData.labResults.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
                      <Activity className="h-4 w-4 text-green-500" />
                      Lab Results
                    </h4>
                    <div className="space-y-2">
                      {selectedDocForView.extractedData.labResults.map((result, i) => {
                        const resultObj = result as any;
                        return (
                          <div key={i} className="p-2 bg-slate-50 rounded text-sm">
                            {typeof resultObj === 'object' && resultObj
                              ? `${resultObj.test}: ${resultObj.result}${resultObj.referenceRange ? ` (${resultObj.referenceRange})` : ''}`
                              : String(result || '')}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedDocForView.extractedData.allergies.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-4 w-4 text-orange-500" />
                      Allergies
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedDocForView.extractedData.allergies.map((a, i) => (
                        <Badge key={i} variant="outline" className="text-orange-600 border-orange-300">
                          ⚠️ {a}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {selectedDocForView.notes && (
                  <div>
                    <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
                      <Paperclip className="h-4 w-4" />
                      Notes
                    </h4>
                    <p className="text-sm text-slate-600 bg-slate-50 rounded p-3">{selectedDocForView.notes}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MedicalDocuments;
