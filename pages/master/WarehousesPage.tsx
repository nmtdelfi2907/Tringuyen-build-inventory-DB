import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Warehouse, WarehouseWithDetails, WarehouseStatus, WarehouseType, getWarehouses, addWarehouse, updateWarehouse, WarehouseInsert, WarehouseUpdate } from '../../lib/supabase/warehouse';
import { BranchWithOrg, getBranches } from '../../lib/supabase/branch';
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

const WAREHOUSE_STATUSES: WarehouseStatus[] = ['Active', 'Inactive'];
const WAREHOUSE_TYPES: WarehouseType[] = ['Central', 'Sub', 'Virtual', 'Other'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: WarehouseStatus | 'All';
  branch_code: string | 'All';
}

type WarehouseColumn = keyof WarehouseWithDetails | 'actions' | 'branch_name' | 'org_name';

const COLUMN_CONFIG: Record<WarehouseColumn, { label: string, defaultVisible: boolean }> = {
    wh_code: { label: 'Warehouse Code', defaultVisible: true },
    wh_name: { label: 'Warehouse Name', defaultVisible: true },
    branch_code: { label: 'Branch Code', defaultVisible: false },
    branch_name: { label: 'Branch', defaultVisible: true },
    org_name: { label: 'Organization', defaultVisible: true },
    address: { label: 'Address', defaultVisible: false },
    storage_capacity: { label: 'Capacity', defaultVisible: true },
    warehouse_type: { label: 'Type', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
    mdm_branch: { label: 'Branch Details', defaultVisible: false },
};


const WarehousesPage: React.FC = () => {
  const [warehouses, setWarehouses] = useState<WarehouseWithDetails[]>([]);
  const [branches, setBranches] = useState<BranchWithOrg[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentWarehouse, setCurrentWarehouse] = useState<Partial<Warehouse> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', branch_code: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as WarehouseColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [warehouseData, branchData] = await Promise.all([getWarehouses(), getBranches()]);
      setWarehouses(warehouseData);
      setBranches(branchData);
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

  const filteredWarehouses = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return warehouses.filter(wh => 
      (wh.wh_code.toLowerCase().includes(lowercasedSearchTerm) ||
       wh.wh_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || wh.status === filters.status) &&
      (filters.branch_code === 'All' || wh.branch_code === filters.branch_code)
    );
  }, [warehouses, filters]);

  const totalPages = Math.ceil(filteredWarehouses.length / ITEMS_PER_PAGE);
  const paginatedWarehouses = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredWarehouses.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredWarehouses, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentWarehouse({ wh_code: '', wh_name: '', branch_code: branches[0]?.branch_code || '', status: 'Active', created_by: 'admin' });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (warehouse: WarehouseWithDetails) => {
    setCurrentWarehouse(warehouse);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentWarehouse) return;

    const { wh_code, wh_name, branch_code } = currentWarehouse;
    if (!wh_code || !wh_name || !branch_code) {
        showToast('Warehouse Code, Name, and Branch are required.', 'error');
        return;
    }

    try {
        if (isEditing) {
            const updatePayload: WarehouseUpdate = {
                wh_name: currentWarehouse.wh_name!,
                branch_code: currentWarehouse.branch_code!,
                address: currentWarehouse.address,
                storage_capacity: currentWarehouse.storage_capacity,
                warehouse_type: currentWarehouse.warehouse_type,
                status: currentWarehouse.status!,
            };
            await updateWarehouse(wh_code, updatePayload);
            showToast('Warehouse updated successfully!', 'success');
        } else {
            await addWarehouse(currentWarehouse as WarehouseInsert);
            showToast('Warehouse added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentWarehouse(null);
        fetchData(); // Refetch all data
    } catch (err: unknown) {
        console.error('Error saving warehouse:', err);
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) {
            errorMessage = err.message;
        } else if (typeof err === 'object' && err !== null && 'message' in err && typeof err.message === 'string') {
            errorMessage = err.message;
        } else if (typeof err === 'string') {
            errorMessage = err;
        }
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} Warehouse: ${errorMessage}`, 'error');
    }
  };


  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([key, visible]) => visible && key !== 'actions' && key !== 'mdm_branch')
        .map(([key]) => key);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as WarehouseColumn].label).join(',');
    
    const rows = filteredWarehouses.map(wh => 
      visibleColumns.map(key => {
        let value: any;
        if (key === 'branch_name') {
            value = wh.mdm_branch?.branch_name || wh.branch_code;
        } else if (key === 'org_name') {
            value = wh.mdm_branch?.mdm_organization?.org_name || 'N/A';
        } else {
            value = wh[key as keyof WarehouseWithDetails];
        }
        const stringValue = value === null || value === undefined ? '' : String(value);
        return `"${stringValue.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'warehouses_export.csv');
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
          <h1 className="text-2xl font-bold">Manage Warehouses</h1>
          <p className="text-sm text-gray-500">Manage warehouses linked to branches for inventory transactions.</p>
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
                        .filter(([key]) => key !== 'mdm_branch')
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
              placeholder="Filter by Warehouse Code or Name..." 
              value={filters.searchTerm} 
              onChange={e => handleFilterChange('searchTerm', e.target.value)}
            />
            <Select value={filters.branch_code} onChange={e => handleFilterChange('branch_code', e.target.value)}>
                <option value="All">All Branches</option>
                {branches.map(b => <option key={b.branch_code} value={b.branch_code}>{b.branch_name}</option>)}
            </Select>
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {WAREHOUSE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                : paginatedWarehouses.length === 0 ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center">No Warehouses found.</TableCell></TableRow>) 
                : (
                  paginatedWarehouses.map((wh) => (
                    <TableRow key={wh.wh_code} onDoubleClick={() => handleEdit(wh)} className="cursor-pointer">
                      {columnVisibility.wh_code && <TableCell className="font-medium">{wh.wh_code}</TableCell>}
                      {columnVisibility.wh_name && <TableCell>{wh.wh_name}</TableCell>}
                      {columnVisibility.branch_code && <TableCell>{wh.branch_code}</TableCell>}
                      {columnVisibility.branch_name && <TableCell>{wh.mdm_branch?.branch_name || 'N/A'}</TableCell>}
                      {columnVisibility.org_name && <TableCell>{wh.mdm_branch?.mdm_organization?.org_name || 'N/A'}</TableCell>}
                      {columnVisibility.address && <TableCell className="max-w-xs truncate">{wh.address || 'N/A'}</TableCell>}
                      {columnVisibility.storage_capacity && <TableCell>{wh.storage_capacity ?? 'N/A'}</TableCell>}
                      {columnVisibility.warehouse_type && <TableCell>{wh.warehouse_type || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={wh.status === 'Active' ? 'success' : 'destructive'}>{wh.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{wh.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(wh.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(wh)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredWarehouses.length)}</strong> of <strong>{filteredWarehouses.length}</strong> records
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
      
      {isDialogOpen && currentWarehouse && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Warehouse' : 'Add New Warehouse'}</DialogTitle>
                    <DialogDescription>Manage Warehouse details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                      <Label htmlFor="wh_code" required>Code</Label>
                      <Input id="wh_code" value={currentWarehouse.wh_code || ''} 
                             onChange={(e) => setCurrentWarehouse({...currentWarehouse, wh_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                             maxLength={50}
                             required
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="wh_name" required>Name</Label>
                      <Input id="wh_name" value={currentWarehouse.wh_name || ''} 
                             onChange={(e) => setCurrentWarehouse({...currentWarehouse, wh_name: e.target.value})} 
                             maxLength={255}
                             required
                      />
                  </div>
                   <div className="space-y-2">
                    <Label htmlFor="branch_code" required>Branch</Label>
                    <Select id="branch_code" value={currentWarehouse.branch_code} onChange={(e) => setCurrentWarehouse({...currentWarehouse, branch_code: e.target.value})}>
                        {branches.map(b => <option key={b.branch_code} value={b.branch_code}>{b.branch_name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="storage_capacity">Capacity</Label>
                      <Input id="storage_capacity" type="number" value={currentWarehouse.storage_capacity || ''} 
                             onChange={(e) => setCurrentWarehouse({...currentWarehouse, storage_capacity: e.target.value ? Number(e.target.value) : null})} 
                      />
                  </div>
                   <div className="space-y-2">
                    <Label htmlFor="warehouse_type">Type</Label>
                    <Select id="warehouse_type" value={currentWarehouse.warehouse_type || ''} onChange={(e) => setCurrentWarehouse({...currentWarehouse, warehouse_type: e.target.value as WarehouseType})}>
                        <option value="">(Select a type)</option>
                        {WAREHOUSE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentWarehouse.status} onChange={(e) => setCurrentWarehouse({...currentWarehouse, status: e.target.value as WarehouseStatus})}>
                        {WAREHOUSE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="address">Address</Label>
                      <Textarea id="address" value={currentWarehouse.address || ''} 
                                onChange={(e) => setCurrentWarehouse({...currentWarehouse, address: e.target.value})} 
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

export default WarehousesPage;