import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Branch, BranchWithOrg, BranchStatus, getBranches, addBranch, updateBranch, BranchInsert, BranchUpdate } from '../../lib/supabase/branch';
import { Organization, getOrganizations } from '../../lib/supabase/organization';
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

const BRANCH_STATUSES: BranchStatus[] = ['Active', 'Inactive'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: BranchStatus | 'All';
  org_code: string | 'All';
}

type BranchColumn = keyof BranchWithOrg | 'actions' | 'org_name';

const COLUMN_CONFIG: Record<BranchColumn, { label: string, defaultVisible: boolean }> = {
    branch_code: { label: 'Branch Code', defaultVisible: true },
    branch_name: { label: 'Branch Name', defaultVisible: true },
    org_code: { label: 'Org Code', defaultVisible: false },
    org_name: { label: 'Organization', defaultVisible: true },
    address: { label: 'Address', defaultVisible: false },
    phone: { label: 'Phone', defaultVisible: true },
    email: { label: 'Email', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
    mdm_organization: { label: 'Organization', defaultVisible: false }, // Hide internal object
};


const BranchesPage: React.FC = () => {
  const [branches, setBranches] = useState<BranchWithOrg[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentBranch, setCurrentBranch] = useState<Partial<Branch> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', org_code: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as BranchColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [branchData, orgData] = await Promise.all([getBranches(), getOrganizations()]);
      setBranches(branchData);
      setOrganizations(orgData);
    } catch (err: unknown) {
      let errorMessage = "Failed to fetch data.";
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

  const filteredBranches = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return branches.filter(branch => 
      (branch.branch_code.toLowerCase().includes(lowercasedSearchTerm) ||
       branch.branch_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || branch.status === filters.status) &&
      (filters.org_code === 'All' || branch.org_code === filters.org_code)
    );
  }, [branches, filters]);

  const totalPages = Math.ceil(filteredBranches.length / ITEMS_PER_PAGE);
  const paginatedBranches = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredBranches.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredBranches, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentBranch({ branch_code: '', branch_name: '', org_code: organizations[0]?.org_code || '', address: '', phone: '', email: '', status: 'Active', created_by: 'admin' });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (branch: BranchWithOrg) => {
    setCurrentBranch(branch);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentBranch) return;

    const { branch_code, branch_name, org_code } = currentBranch;
    if (!branch_code || !branch_name || !org_code) {
        showToast('Branch Code, Name, and Organization are required.', 'error');
        return;
    }

    try {
        if (isEditing) {
            const updatePayload: BranchUpdate = {
                branch_name: currentBranch.branch_name!,
                org_code: currentBranch.org_code!,
                address: currentBranch.address,
                phone: currentBranch.phone,
                email: currentBranch.email,
                status: currentBranch.status!,
            };
            await updateBranch(branch_code, updatePayload);
            showToast('Branch updated successfully!', 'success');
        } else {
            await addBranch(currentBranch as BranchInsert);
            showToast('Branch added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentBranch(null);
        fetchData(); // Refetch all data
    } catch (err: unknown) {
        console.error('Error saving branch:', err);
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) {
            errorMessage = err.message;
        } else if (typeof err === 'object' && err !== null && 'message' in err && typeof err.message === 'string') {
            errorMessage = err.message;
        } else if (typeof err === 'string') {
            errorMessage = err;
        }
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} Branch: ${errorMessage}`, 'error');
    }
  };


  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([key, visible]) => visible && key !== 'actions' && key !== 'mdm_organization')
        .map(([key]) => key);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as BranchColumn].label).join(',');
    
    const rows = filteredBranches.map(branch => 
      visibleColumns.map(key => {
        let value: any;
        if (key === 'org_name') {
            value = branch.mdm_organization?.org_name || branch.org_code;
        } else {
            value = branch[key as keyof BranchWithOrg];
        }
        const stringValue = value === null || value === undefined ? '' : String(value);
        return `"${stringValue.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'branches_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Data exported successfully!', 'success');
  };

  const renderSkeleton = () => [...Array(10)].map((_, i) => (
    <TableRow key={i}>
      {Object.entries(COLUMN_CONFIG).map(([key, { defaultVisible }]) => defaultVisible ? <TableCell key={key}><Skeleton className="h-4 w-full" /></TableCell> : null)}
    </TableRow>
  ));
  
  const getVisibleColSpan = () => Object.values(columnVisibility).filter(v => v).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Branches</h1>
          <p className="text-sm text-gray-500">Manage branch entities, which are dependent on Organizations.</p>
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
                    {Object.entries(COLUMN_CONFIG)
                        .filter(([key]) => key !== 'mdm_organization') // Hide internal field from user
                        .map(([key, { label }]) => (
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
              placeholder="Filter by Branch Code or Name..." 
              value={filters.searchTerm} 
              onChange={e => handleFilterChange('searchTerm', e.target.value)}
            />
            <Select value={filters.org_code} onChange={e => handleFilterChange('org_code', e.target.value)}>
                <option value="All">All Organizations</option>
                {organizations.map(org => <option key={org.org_code} value={org.org_code}>{org.org_name}</option>)}
            </Select>
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {BRANCH_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                : paginatedBranches.length === 0 ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center">No Branches found.</TableCell></TableRow>) 
                : (
                  paginatedBranches.map((branch) => (
                    <TableRow key={branch.branch_code} onDoubleClick={() => handleEdit(branch)} className="cursor-pointer">
                      {columnVisibility.branch_code && <TableCell className="font-medium">{branch.branch_code}</TableCell>}
                      {columnVisibility.branch_name && <TableCell>{branch.branch_name}</TableCell>}
                      {columnVisibility.org_code && <TableCell>{branch.org_code}</TableCell>}
                      {columnVisibility.org_name && <TableCell>{branch.mdm_organization?.org_name || 'N/A'}</TableCell>}
                      {columnVisibility.address && <TableCell className="max-w-xs truncate">{branch.address || 'N/A'}</TableCell>}
                      {columnVisibility.phone && <TableCell>{branch.phone || 'N/A'}</TableCell>}
                      {columnVisibility.email && <TableCell>{branch.email || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={branch.status === 'Active' ? 'success' : 'destructive'}>{branch.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{branch.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(branch.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(branch)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredBranches.length)}</strong> of <strong>{filteredBranches.length}</strong> records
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
      
      {isDialogOpen && currentBranch && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Branch' : 'Add New Branch'}</DialogTitle>
                    <DialogDescription>Manage Branch details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="branch_code" required>Code</Label>
                      <Input id="branch_code" value={currentBranch.branch_code || ''} 
                             onChange={(e) => setCurrentBranch({...currentBranch, branch_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                             maxLength={50}
                             required
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="branch_name" required>Name</Label>
                      <Input id="branch_name" value={currentBranch.branch_name || ''} 
                             onChange={(e) => setCurrentBranch({...currentBranch, branch_name: e.target.value})} 
                             maxLength={255}
                             required
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="org_code" required>Organization</Label>
                    <Select id="org_code" value={currentBranch.org_code} onChange={(e) => setCurrentBranch({...currentBranch, org_code: e.target.value})}>
                        {organizations.map(org => <option key={org.org_code} value={org.org_code}>{org.org_name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input id="phone" type="tel" value={currentBranch.phone || ''} 
                             onChange={(e) => setCurrentBranch({...currentBranch, phone: e.target.value})} 
                             maxLength={20}
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" value={currentBranch.email || ''} 
                             onChange={(e) => setCurrentBranch({...currentBranch, email: e.target.value})} 
                             maxLength={100}
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentBranch.status} onChange={(e) => setCurrentBranch({...currentBranch, status: e.target.value as BranchStatus})}>
                        {BRANCH_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Textarea id="address" value={currentBranch.address || ''} 
                                onChange={(e) => setCurrentBranch({...currentBranch, address: e.target.value})} 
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

export default BranchesPage;