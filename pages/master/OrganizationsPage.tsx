import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Organization, OrganizationStatus, getOrganizations, addOrganization, updateOrganization, OrganizationInsert, OrganizationUpdate } from '../../lib/supabase/organization';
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

const ORGANIZATION_STATUSES: OrganizationStatus[] = ['Active', 'Inactive'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: OrganizationStatus | 'All';
}

type OrganizationColumn = keyof Organization | 'actions';

const COLUMN_CONFIG: Record<OrganizationColumn, { label: string, defaultVisible: boolean }> = {
    org_code: { label: 'Code', defaultVisible: true },
    org_name: { label: 'Name', defaultVisible: true },
    address: { label: 'Address', defaultVisible: false },
    phone: { label: 'Phone', defaultVisible: true },
    email: { label: 'Email', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
};

const OrganizationsPage: React.FC = () => {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentOrganization, setCurrentOrganization] = useState<Partial<Organization> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as OrganizationColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const fetchOrganizations = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getOrganizations();
      setOrganizations(data);
    } catch (err: unknown) {
      let errorMessage = "Failed to fetch organizations.";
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
    fetchOrganizations();
  }, [fetchOrganizations]);

  const filteredOrganizations = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return organizations.filter(org => 
      (org.org_code.toLowerCase().includes(lowercasedSearchTerm) ||
       org.org_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || org.status === filters.status)
    );
  }, [organizations, filters]);

  const totalPages = Math.ceil(filteredOrganizations.length / ITEMS_PER_PAGE);
  const paginatedOrganizations = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredOrganizations.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredOrganizations, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentOrganization({ org_code: '', org_name: '', address: '', phone: '', email: '', status: 'Active', created_by: 'admin' });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (org: Organization) => {
    setCurrentOrganization(org);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentOrganization) return;

    const { org_code, org_name } = currentOrganization;
    if (!org_code || !org_name) {
        showToast('Organization Code and Name are required.', 'error');
        return;
    }

    try {
        if (isEditing) {
            const updatePayload: OrganizationUpdate = {
                org_name: currentOrganization.org_name!,
                address: currentOrganization.address,
                phone: currentOrganization.phone,
                email: currentOrganization.email,
                status: currentOrganization.status!,
            };
            await updateOrganization(org_code, updatePayload);
            showToast('Organization updated successfully!', 'success');
        } else {
            await addOrganization(currentOrganization as OrganizationInsert);
            showToast('Organization added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentOrganization(null);
        fetchOrganizations();
    } catch (err: unknown) {
        console.error('Error saving organization:', err);
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) {
            errorMessage = err.message;
        } else if (typeof err === 'object' && err !== null && 'message' in err && typeof err.message === 'string') {
            errorMessage = err.message;
        } else if (typeof err === 'string') {
            errorMessage = err;
        }
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} Organization: ${errorMessage}`, 'error');
    }
  };


  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([_, visible]) => visible && _ !== 'actions')
        .map(([key]) => key as keyof Organization);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as OrganizationColumn].label).join(',');
    
    const rows = filteredOrganizations.map(org => 
      visibleColumns.map(key => {
        const value = org[key] === null || org[key] === undefined ? '' : String(org[key]);
        return `"${value.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'organizations_export.csv');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Organizations</h1>
          <p className="text-sm text-gray-500">The highest level in the hierarchical structure of Inventory Xcloud.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                        Columns <ChevronDown className="ml-2 h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {Object.entries(COLUMN_CONFIG).map(([key, { label }]) => (
                        <div key={key} className="flex items-center px-2 py-1.5 text-sm">
                            <Checkbox 
                                id={`col-${key}`}
                                checked={columnVisibility[key]}
                                onClick={() => setColumnVisibility(prev => ({...prev, [key]: !prev[key]}))}
                            />
                            <Label htmlFor={`col-${key}`} className="ml-2 cursor-pointer">{label}</Label>
                        </div>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={handleExportCSV}>
                <Download className="mr-2 h-4 w-4"/> Export CSV
            </Button>
            <Button onClick={handleAddNew}>
                <PlusCircle className="mr-2 h-4 w-4"/> Add New
            </Button>
        </div>
      </div>
      
      <Card>
        <div className="p-4 border-b">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input 
              placeholder="Filter by Code or Name..." 
              value={filters.searchTerm} 
              onChange={e => handleFilterChange('searchTerm', e.target.value)}
              className="md:col-span-2"
            />
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {ORGANIZATION_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                error ? (<TableRow><TableCell colSpan={Object.values(columnVisibility).filter(v=>v).length} className="text-center text-red-500">{error}</TableCell></TableRow>) 
                : paginatedOrganizations.length === 0 ? (<TableRow><TableCell colSpan={Object.values(columnVisibility).filter(v=>v).length} className="text-center">No Organizations found.</TableCell></TableRow>) 
                : (
                  paginatedOrganizations.map((org) => (
                    <TableRow key={org.org_code} onDoubleClick={() => handleEdit(org)} className="cursor-pointer">
                      {columnVisibility.org_code && <TableCell className="font-medium">{org.org_code}</TableCell>}
                      {columnVisibility.org_name && <TableCell>{org.org_name}</TableCell>}
                      {columnVisibility.address && <TableCell className="max-w-xs truncate">{org.address || 'N/A'}</TableCell>}
                      {columnVisibility.phone && <TableCell>{org.phone || 'N/A'}</TableCell>}
                      {columnVisibility.email && <TableCell>{org.email || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={org.status === 'Active' ? 'success' : 'destructive'}>{org.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{org.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(org.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(org)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredOrganizations.length)}</strong> of <strong>{filteredOrganizations.length}</strong> records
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
      
      {isDialogOpen && currentOrganization && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Organization' : 'Add New Organization'}</DialogTitle>
                    <DialogDescription>Manage Organization details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                      <Label htmlFor="org_code" required>Code</Label>
                      <Input id="org_code" value={currentOrganization.org_code || ''} 
                             onChange={(e) => setCurrentOrganization({...currentOrganization, org_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                             maxLength={50}
                             required
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="org_name" required>Name</Label>
                      <Input id="org_name" value={currentOrganization.org_name || ''} 
                             onChange={(e) => setCurrentOrganization({...currentOrganization, org_name: e.target.value})} 
                             maxLength={255}
                             required
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input id="phone" type="tel" value={currentOrganization.phone || ''} 
                             onChange={(e) => setCurrentOrganization({...currentOrganization, phone: e.target.value})} 
                             maxLength={20}
                      />
                  </div>
                   <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" value={currentOrganization.email || ''} 
                             onChange={(e) => setCurrentOrganization({...currentOrganization, email: e.target.value})} 
                             maxLength={100}
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentOrganization.status} onChange={(e) => setCurrentOrganization({...currentOrganization, status: e.target.value as OrganizationStatus})}>
                        {ORGANIZATION_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Textarea id="address" value={currentOrganization.address || ''} 
                                onChange={(e) => setCurrentOrganization({...currentOrganization, address: e.target.value})} 
                                maxLength={500}
                      />
                  </div>
                </div>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleDialogSave}>Save</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default OrganizationsPage;