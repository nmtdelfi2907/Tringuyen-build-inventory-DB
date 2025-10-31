import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Partner, PartnerStatus, PartnerType, getPartners, addPartner, updatePartner, PartnerInsert, PartnerUpdate } from '../../lib/supabase/partner';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardFooter } from '../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Select } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { Checkbox } from '../../components/ui/checkbox';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator } from '../../components/ui/dropdown-menu';
import { PlusCircle, Edit, Download, ChevronDown } from 'lucide-react';
import { Textarea } from '../../components/ui/textarea';

const PARTNER_STATUSES: PartnerStatus[] = ['Active', 'Inactive'];
const PARTNER_TYPES: PartnerType[] = ['Supplier', 'Customer', '3PL', 'Internal'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: PartnerStatus | 'All';
  partner_type: PartnerType | 'All';
}

type PartnerColumn = keyof Partner | 'actions';

const COLUMN_CONFIG: Record<PartnerColumn, { label: string, defaultVisible: boolean }> = {
    partner_code: { label: 'Code', defaultVisible: true },
    partner_name: { label: 'Name', defaultVisible: true },
    partner_type: { label: 'Type', defaultVisible: true },
    address: { label: 'Address', defaultVisible: false },
    phone: { label: 'Phone', defaultVisible: true },
    email: { label: 'Email', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
};

const PartnersPage: React.FC = () => {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentPartner, setCurrentPartner] = useState<Partial<Partner> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', partner_type: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as PartnerColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getPartners();
      setPartners(data);
    } catch (err: unknown) {
      let errorMessage = "Failed to fetch partners.";
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredPartners = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return partners.filter(p => 
      (p.partner_code.toLowerCase().includes(lowercasedSearchTerm) ||
       p.partner_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || p.status === filters.status) &&
      (filters.partner_type === 'All' || p.partner_type === filters.partner_type)
    );
  }, [partners, filters]);

  const totalPages = Math.ceil(filteredPartners.length / ITEMS_PER_PAGE);
  const paginatedPartners = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredPartners.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredPartners, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentPartner({ partner_code: '', partner_name: '', partner_type: 'Supplier', address: '', phone: '', email: '', status: 'Active', created_by: 'admin' });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (partner: Partner) => {
    setCurrentPartner(partner);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentPartner) return;

    const { partner_code, partner_name } = currentPartner;
    if (!partner_code || !partner_name) {
        showToast('Partner Code and Name are required.', 'error');
        return;
    }

    try {
        if (isEditing) {
            const updatePayload: PartnerUpdate = {
                partner_name: currentPartner.partner_name!,
                partner_type: currentPartner.partner_type!,
                address: currentPartner.address,
                phone: currentPartner.phone,
                email: currentPartner.email,
                status: currentPartner.status!,
            };
            await updatePartner(partner_code, updatePayload);
            showToast('Partner updated successfully!', 'success');
        } else {
            await addPartner(currentPartner as PartnerInsert);
            showToast('Partner added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentPartner(null);
        fetchData();
    } catch (err: unknown) {
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) errorMessage = err.message;
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} partner: ${errorMessage}`, 'error');
    }
  };

  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([_, visible]) => visible && _ !== 'actions')
        .map(([key]) => key as keyof Partner);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as PartnerColumn].label).join(',');
    
    const rows = filteredPartners.map(p => 
      visibleColumns.map(key => {
        const value = p[key] === null || p[key] === undefined ? '' : String(p[key]);
        return `"${value.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'partners_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Data exported successfully!', 'success');
  };

  const renderSkeleton = () => [...Array(10)].map((_, i) => (
    <TableRow key={i}>
      {Object.values(columnVisibility).map((visible, j) => visible ? <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell> : null)}
    </TableRow>
  ));
  
  const getVisibleColSpan = () => Object.values(columnVisibility).filter(v => v).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Partners</h1>
          <p className="text-sm text-gray-500">Manage your business partners, including customers and vendors.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline">Columns <ChevronDown className="ml-2 h-4 w-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {Object.entries(COLUMN_CONFIG).map(([key, { label }]) => (
                        <div key={key} className="flex items-center px-2 py-1.5 text-sm">
                            <Checkbox id={`col-${key}`} checked={columnVisibility[key]} onClick={() => setColumnVisibility(prev => ({...prev, [key]: !prev[key]}))} />
                            <Label htmlFor={`col-${key}`} className="ml-2 cursor-pointer">{label}</Label>
                        </div>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={handleExportCSV}><Download className="mr-2 h-4 w-4"/> Export CSV</Button>
            <Button variant="info" onClick={handleAddNew}><PlusCircle className="mr-2 h-4 w-4"/> Add New</Button>
        </div>
      </div>
      
      <Card>
        <div className="p-4 border-b">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input 
              placeholder="Filter by Code or Name..." 
              value={filters.searchTerm} 
              onChange={e => handleFilterChange('searchTerm', e.target.value)}
            />
            <Select value={filters.partner_type} onChange={e => handleFilterChange('partner_type', e.target.value)}>
                <option value="All">All Types</option>
                {PARTNER_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {PARTNER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {Object.entries(COLUMN_CONFIG).map(([key, { label }]) => columnVisibility[key] && <TableHead key={key}>{label}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? renderSkeleton() :
                error ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center text-red-500">{error}</TableCell></TableRow>) 
                : paginatedPartners.length === 0 ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center">No Partners found.</TableCell></TableRow>) 
                : (
                  paginatedPartners.map((p) => (
                    <TableRow key={p.partner_code} onDoubleClick={() => handleEdit(p)} className="cursor-pointer">
                      {columnVisibility.partner_code && <TableCell className="font-medium">{p.partner_code}</TableCell>}
                      {columnVisibility.partner_name && <TableCell>{p.partner_name}</TableCell>}
                      {columnVisibility.partner_type && <TableCell>{p.partner_type}</TableCell>}
                      {columnVisibility.address && <TableCell className="max-w-xs truncate">{p.address || 'N/A'}</TableCell>}
                      {columnVisibility.phone && <TableCell>{p.phone || 'N/A'}</TableCell>}
                      {columnVisibility.email && <TableCell>{p.email || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={p.status === 'Active' ? 'success' : 'destructive'}>{p.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{p.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(p.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(p)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
                      </TableCell>}
                    </TableRow>
                  ))
                )}
            </TableBody>
          </Table>
        </CardContent>
        {totalPages > 0 && (
            <CardFooter className="flex items-center justify-between p-4 border-t">
                <div className="text-sm text-gray-500">
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredPartners.length)}</strong> of <strong>{filteredPartners.length}</strong> records
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                    >
                        Previous
                    </Button>
                    <span className="text-sm">Page {currentPage} of {totalPages}</span>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                    >
                        Next
                    </Button>
                </div>
            </CardFooter>
        )}
      </Card>
      
      {isDialogOpen && currentPartner && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Partner' : 'Add New Partner'}</DialogTitle>
                    <DialogDescription>Manage partner details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                      <Label htmlFor="partner_code" required>Code</Label>
                      <Input id="partner_code" value={currentPartner.partner_code || ''} 
                             onChange={(e) => setCurrentPartner({...currentPartner, partner_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                             maxLength={50}
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="partner_name" required>Name</Label>
                      <Input id="partner_name" value={currentPartner.partner_name || ''} 
                             onChange={(e) => setCurrentPartner({...currentPartner, partner_name: e.target.value})} 
                             maxLength={255}
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="partner_type" required>Type</Label>
                    <Select id="partner_type" value={currentPartner.partner_type} onChange={(e) => setCurrentPartner({...currentPartner, partner_type: e.target.value as PartnerType})}>
                        {PARTNER_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                   <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input id="phone" type="tel" value={currentPartner.phone || ''} 
                             onChange={(e) => setCurrentPartner({...currentPartner, phone: e.target.value})} 
                             maxLength={20}
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" value={currentPartner.email || ''} 
                             onChange={(e) => setCurrentPartner({...currentPartner, email: e.target.value})} 
                             maxLength={100}
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentPartner.status} onChange={(e) => setCurrentPartner({...currentPartner, status: e.target.value as PartnerStatus})}>
                        {PARTNER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Textarea id="address" value={currentPartner.address || ''} 
                                onChange={(e) => setCurrentPartner({...currentPartner, address: e.target.value})} 
                                maxLength={500}
                      />
                  </div>
                </div>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                    <Button variant="primary" onClick={handleDialogSave}>Save</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default PartnersPage;