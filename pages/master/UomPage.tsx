import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Uom, UomRole, UomStatus, UomType, getUoms, addUom, updateUom, UomInsert, UomUpdate } from '../../lib/supabase/uom';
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

const UOM_TYPES: UomType[] = ['Piece', 'Weight', 'Volume', 'Length', 'Area', 'Time'];
const UOM_ROLES: UomRole[] = ['Base', 'Alt'];
const UOM_STATUSES: UomStatus[] = ['Active', 'Inactive'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: UomStatus | 'All';
  uom_role: UomRole | 'All';
}

type UomColumn = keyof Uom | 'actions';

const COLUMN_CONFIG: Record<UomColumn, { label: string, defaultVisible: boolean }> = {
    uom_code: { label: 'Code', defaultVisible: true },
    uom_name: { label: 'Name', defaultVisible: true },
    uom_type: { label: 'Type', defaultVisible: true },
    uom_role: { label: 'Role', defaultVisible: true },
    base_uom_code: { label: 'Base UoM', defaultVisible: true },
    conversion_factor: { label: 'Factor', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
};


const UomPage: React.FC = () => {
  const [uoms, setUoms] = useState<Uom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentUom, setCurrentUom] = useState<Partial<Uom> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', uom_role: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as UomColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const baseUoms = useMemo(() => uoms.filter(u => u.uom_role === 'Base'), [uoms]);

  const fetchUoms = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getUoms();
      setUoms(data);
    } catch (err: unknown) {
      let errorMessage = "Failed to fetch UoMs.";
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
    fetchUoms();
  }, [fetchUoms]);

  const filteredUoms = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return uoms.filter(uom => 
      (uom.uom_code.toLowerCase().includes(lowercasedSearchTerm) ||
      uom.uom_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || uom.status === filters.status) &&
      (filters.uom_role === 'All' || uom.uom_role === filters.uom_role)
    );
  }, [uoms, filters]);

  const totalPages = Math.ceil(filteredUoms.length / ITEMS_PER_PAGE);
  const paginatedUoms = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredUoms.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredUoms, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentUom({ uom_code: '', uom_name: '', uom_type: 'Piece', uom_role: 'Base', status: 'Active', created_by: 'admin' });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (uom: Uom) => {
    setCurrentUom(uom);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentUom) return;
    const { uom_code, uom_name, uom_type, uom_role, base_uom_code, conversion_factor, status } = currentUom;
    
    if (!uom_code || !uom_name || !uom_type || !uom_role || !status) {
        showToast('Please fill in all required fields.', 'error'); return;
    }
    if (uom_role === 'Alt' && (!base_uom_code || !conversion_factor || conversion_factor <= 0)) {
        showToast('For Alt UoM, a Base UoM and a positive Conversion Factor are required.', 'error'); return;
    }

    try {
      if (isEditing) {
        const updatePayload: UomUpdate = {
          uom_name: uom_name!,
          uom_type: uom_type!,
          uom_role: uom_role!,
          base_uom_code: uom_role === 'Base' ? null : base_uom_code,
          conversion_factor: uom_role === 'Base' ? null : conversion_factor,
          status: status!,
        };
        await updateUom(uom_code, updatePayload);
        showToast('UoM updated successfully!', 'success');
      } else {
        let payload = { ...currentUom };
        if (payload.uom_role === 'Base') {
          payload.base_uom_code = null;
          payload.conversion_factor = null;
        }
        await addUom(payload as UomInsert);
        showToast('UoM added successfully!', 'success');
      }
      setIsDialogOpen(false);
      setCurrentUom(null);
      fetchUoms();
    } catch (err: unknown) {
      console.error('Error saving UoM:', err);
      let errorMessage = 'An unknown error occurred.';
      if (err instanceof Error) {
          errorMessage = err.message;
      } else if (typeof err === 'object' && err !== null && 'message' in err && typeof err.message === 'string') {
          errorMessage = err.message;
      } else if (typeof err === 'string') {
          errorMessage = err;
      }
      
      const action = isEditing ? 'updating' : 'adding';
      showToast(`Error ${action} UoM: ${errorMessage}`, 'error');
    }
  };

  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([_, visible]) => visible && _ !== 'actions')
        .map(([key]) => key as keyof Uom);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as UomColumn].label).join(',');
    
    const rows = filteredUoms.map(uom => 
      visibleColumns.map(key => {
        const value = uom[key] === null || uom[key] === undefined ? '' : String(uom[key]);
        return `"${value.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'uom_export.csv');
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Manage Units of Measurement</h1>
          <p className="text-sm text-gray-500">Filter, manage, and export your master UoM data.</p>
        </div>
        <div className="flex items-center gap-2">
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
            <Button variant="info" onClick={handleAddNew}>
                <PlusCircle className="mr-2 h-4 w-4"/> Add New
            </Button>
        </div>
      </div>
      
      <Card>
        <div className="p-4 border-b">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <Input 
              placeholder="Filter by Code or Name..." 
              value={filters.searchTerm} 
              onChange={e => handleFilterChange('searchTerm', e.target.value)}
              className="sm:col-span-2 md:col-span-2"
            />
            <Select value={filters.uom_role} onChange={e => handleFilterChange('uom_role', e.target.value)}>
                <option value="All">All Roles</option>
                {UOM_ROLES.map(role => <option key={role} value={role}>{role}</option>)}
            </Select>
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {UOM_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                : paginatedUoms.length === 0 ? (<TableRow><TableCell colSpan={Object.values(columnVisibility).filter(v=>v).length} className="text-center">No UoMs found for the current filters.</TableCell></TableRow>) 
                : (
                  paginatedUoms.map((uom) => (
                    <TableRow key={uom.uom_code} onDoubleClick={() => handleEdit(uom)} className="cursor-pointer">
                      {columnVisibility.uom_code && <TableCell className="font-medium">{uom.uom_code}</TableCell>}
                      {columnVisibility.uom_name && <TableCell>{uom.uom_name}</TableCell>}
                      {columnVisibility.uom_type && <TableCell>{uom.uom_type}</TableCell>}
                      {columnVisibility.uom_role && <TableCell><Badge variant={uom.uom_role === 'Base' ? 'default' : 'outline'}>{uom.uom_role}</Badge></TableCell>}
                      {columnVisibility.base_uom_code && <TableCell>{uom.base_uom_code || 'N/A'}</TableCell>}
                      {columnVisibility.conversion_factor && <TableCell>{uom.conversion_factor || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={uom.status === 'Active' ? 'success' : 'destructive'}>{uom.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{uom.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(uom.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(uom)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredUoms.length)}</strong> of <strong>{filteredUoms.length}</strong> records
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
      
      {isDialogOpen && currentUom && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit UoM' : 'Add New UoM'}</DialogTitle>
                    <DialogDescription>Define the unit of measurement details. Changes will be reflected across the system.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                      <Label htmlFor="uom_code" required>Code</Label>
                      <Input id="uom_code" value={currentUom.uom_code || ''} 
                             onChange={(e) => setCurrentUom({...currentUom, uom_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="uom_name" required>Name</Label>
                      <Input id="uom_name" value={currentUom.uom_name || ''} 
                             onChange={(e) => setCurrentUom({...currentUom, uom_name: e.target.value})} 
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="uom_type" required>Type</Label>
                    <Select id="uom_type" value={currentUom.uom_type} onChange={(e) => setCurrentUom({...currentUom, uom_type: e.target.value as UomType})}>
                        {UOM_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="uom_role" required>Role</Label>
                    <Select id="uom_role" value={currentUom.uom_role} onChange={(e) => setCurrentUom({...currentUom, uom_role: e.target.value as UomRole, base_uom_code: null, conversion_factor: null})}>
                        {UOM_ROLES.map(role => <option key={role} value={role}>{role}</option>)}
                    </Select>
                  </div>
                   {currentUom.uom_role === 'Alt' && (
                    <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="base_uom_code" required>Base UoM</Label>
                          <Select id="base_uom_code" value={currentUom.base_uom_code || ''} onChange={(e) => setCurrentUom({...currentUom, base_uom_code: e.target.value})}>
                              <option value="">Select a Base UoM</option>
                              {baseUoms.map(bu => <option key={bu.uom_code} value={bu.uom_code}>{bu.uom_code} - {bu.uom_name}</option>)}
                          </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="conversion_factor" required>Factor</Label>
                            <Input id="conversion_factor" type="number" value={currentUom.conversion_factor || ''} 
                                   onChange={(e) => setCurrentUom({...currentUom, conversion_factor: parseFloat(e.target.value)})} 
                                   placeholder="e.g., 24 (for 1 BOX = 24 PCS)"/>
                        </div>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentUom.status} onChange={(e) => setCurrentUom({...currentUom, status: e.target.value as UomStatus})}>
                        {UOM_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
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

export default UomPage;