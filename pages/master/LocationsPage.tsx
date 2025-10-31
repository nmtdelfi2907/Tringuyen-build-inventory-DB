import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Location, LocationWithDetails, LocationStatus, getLocations, addLocation, updateLocation, LocationInsert, LocationUpdate } from '../../lib/supabase/location';
import { WarehouseWithDetails, getWarehouses } from '../../lib/supabase/warehouse';
import { GoodsType, getGoodsTypes } from '../../lib/supabase/goodsType';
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
import { MultiSelect } from '../../components/ui/multi-select';

const LOCATION_STATUSES: LocationStatus[] = ['Active', 'Inactive'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: LocationStatus | 'All';
  wh_code: string | 'All';
}

type LocationColumn = keyof LocationWithDetails | 'actions' | 'wh_name' | 'branch_name' | 'org_name';

const COLUMN_CONFIG: Record<LocationColumn, { label: string, defaultVisible: boolean }> = {
    loc_code: { label: 'Location Code', defaultVisible: true },
    loc_name: { label: 'Location Name', defaultVisible: true },
    wh_code: { label: 'WH Code', defaultVisible: false },
    wh_name: { label: 'Warehouse', defaultVisible: true },
    branch_name: { label: 'Branch', defaultVisible: true },
    org_name: { label: 'Organization', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    allowed_goods_types: { label: 'Allowed Types', defaultVisible: false },
    forbidden_goods_types: { label: 'Forbidden Types', defaultVisible: false },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
    mdm_warehouse: { label: 'Warehouse Details', defaultVisible: false },
};

const LocationsPage: React.FC = () => {
  const [locations, setLocations] = useState<LocationWithDetails[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseWithDetails[]>([]);
  const [goodsTypes, setGoodsTypes] = useState<GoodsType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<Partial<Location> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', wh_code: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as LocationColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [locationData, warehouseData, goodsTypesData] = await Promise.all([
        getLocations(), 
        getWarehouses(),
        getGoodsTypes()
      ]);
      setLocations(locationData);
      setWarehouses(warehouseData.filter(w => w.status === 'Active'));
      setGoodsTypes(goodsTypesData.filter(gt => gt.status === 'Active'));
    } catch (err: unknown) {
      let errorMessage = "Failed to fetch data.";
      if (err instanceof Error) errorMessage = err.message;
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredLocations = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return locations.filter(loc => 
      (loc.loc_code.toLowerCase().includes(lowercasedSearchTerm) ||
       loc.loc_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || loc.status === filters.status) &&
      (filters.wh_code === 'All' || loc.wh_code === filters.wh_code)
    );
  }, [locations, filters]);

  const totalPages = Math.ceil(filteredLocations.length / ITEMS_PER_PAGE);
  const paginatedLocations = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredLocations.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredLocations, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentLocation({ 
      wh_code: warehouses[0]?.wh_code || '', 
      loc_code: '', 
      loc_name: '', 
      status: 'Active', 
      created_by: 'admin', 
      allowed_goods_types: [], 
      forbidden_goods_types: [] 
    });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (location: LocationWithDetails) => {
    setCurrentLocation({
        ...location,
        allowed_goods_types: location.allowed_goods_types || [],
        forbidden_goods_types: location.forbidden_goods_types || []
    });
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentLocation) return;

    const { wh_code, loc_code, loc_name, allowed_goods_types, forbidden_goods_types } = currentLocation;
    if (!wh_code || !loc_code || !loc_name) {
        showToast('Warehouse, Location Code, and Name are required.', 'error');
        return;
    }

    const intersection = allowed_goods_types?.filter(value => forbidden_goods_types?.includes(value));
    if (intersection && intersection.length > 0) {
        showToast(`A Goods Type cannot be both Allowed and Forbidden. Conflicting types: ${intersection.join(', ')}`, 'error');
        return;
    }

    const payload = { ...currentLocation };
    payload.allowed_goods_types = payload.allowed_goods_types?.length ? payload.allowed_goods_types : null;
    payload.forbidden_goods_types = payload.forbidden_goods_types?.length ? payload.forbidden_goods_types : null;

    try {
        if (isEditing) {
            await updateLocation(wh_code, loc_code, payload as LocationUpdate);
            showToast('Location updated successfully!', 'success');
        } else {
            await addLocation(payload as LocationInsert);
            showToast('Location added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentLocation(null);
        fetchData();
    } catch (err: unknown) {
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) errorMessage = err.message;
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} Location: ${errorMessage}`, 'error');
    }
  };

  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([key, visible]) => visible && key !== 'actions' && key !== 'mdm_warehouse')
        .map(([key]) => key);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as LocationColumn].label).join(',');
    
    const rows = filteredLocations.map(loc => 
      visibleColumns.map(key => {
        let value: any;
        if (key === 'wh_name') value = loc.mdm_warehouse?.wh_name || loc.wh_code;
        else if (key === 'branch_name') value = loc.mdm_warehouse?.mdm_branch?.branch_name || 'N/A';
        else if (key === 'org_name') value = loc.mdm_warehouse?.mdm_branch?.mdm_organization?.org_name || 'N/A';
        else value = loc[key as keyof LocationWithDetails];
        
        if (Array.isArray(value)) value = value.join('; ');
        const stringValue = value === null || value === undefined ? '' : String(value);
        return `"${stringValue.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'locations_export.csv');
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

  const goodsTypeOptions = useMemo(() => goodsTypes.map(gt => ({
    value: gt.goods_type_code,
    label: `${gt.goods_type_name} (${gt.goods_type_code})`
  })), [goodsTypes]);
  
  const allowedTypeOptions = useMemo(() => {
    const forbidden = currentLocation?.forbidden_goods_types || [];
    return goodsTypeOptions.filter(option => !forbidden.includes(option.value));
  }, [goodsTypeOptions, currentLocation?.forbidden_goods_types]);

  const forbiddenTypeOptions = useMemo(() => {
    const allowed = currentLocation?.allowed_goods_types || [];
    return goodsTypeOptions.filter(option => !allowed.includes(option.value));
  }, [goodsTypeOptions, currentLocation?.allowed_goods_types]);


  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Locations</h1>
          <p className="text-sm text-gray-500">Manage physical storage spots within a Warehouse.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline">Columns <ChevronDown className="ml-2 h-4 w-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {Object.entries(COLUMN_CONFIG).filter(([key]) => key !== 'mdm_warehouse').map(([key, { label }]) => (
                        <div key={key} className="flex items-center px-2 py-1.5 text-sm">
                            <Checkbox id={`col-${key}`} checked={columnVisibility[key]} onClick={() => setColumnVisibility(p => ({...p, [key]: !p[key]}))} />
                            <Label htmlFor={`col-${key}`} className="ml-2 cursor-pointer">{label}</Label>
                        </div>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={handleExportCSV}><Download className="mr-2 h-4 w-4"/> Export CSV</Button>
            <Button onClick={handleAddNew}><PlusCircle className="mr-2 h-4 w-4"/> Add New</Button>
        </div>
      </div>
      
      <Card>
        <div className="p-4 border-b">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input placeholder="Filter by Location Code or Name..." value={filters.searchTerm} onChange={e => handleFilterChange('searchTerm', e.target.value)} />
            <Select value={filters.wh_code} onChange={e => handleFilterChange('wh_code', e.target.value)}>
                <option value="All">All Warehouses</option>
                {warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}
            </Select>
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {LOCATION_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                : paginatedLocations.length === 0 ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center">No Locations found.</TableCell></TableRow>) 
                : (
                  paginatedLocations.map((loc) => (
                    <TableRow key={`${loc.wh_code}-${loc.loc_code}`} onDoubleClick={() => handleEdit(loc)} className="cursor-pointer">
                      {columnVisibility.loc_code && <TableCell className="font-medium">{loc.loc_code}</TableCell>}
                      {columnVisibility.loc_name && <TableCell>{loc.loc_name}</TableCell>}
                      {columnVisibility.wh_code && <TableCell>{loc.wh_code}</TableCell>}
                      {columnVisibility.wh_name && <TableCell>{loc.mdm_warehouse?.wh_name || 'N/A'}</TableCell>}
                      {columnVisibility.branch_name && <TableCell>{loc.mdm_warehouse?.mdm_branch?.branch_name || 'N/A'}</TableCell>}
                      {columnVisibility.org_name && <TableCell>{loc.mdm_warehouse?.mdm_branch?.mdm_organization?.org_name || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={loc.status === 'Active' ? 'success' : 'destructive'}>{loc.status}</Badge></TableCell>}
                      {columnVisibility.allowed_goods_types && <TableCell>{loc.allowed_goods_types?.join(', ') || 'N/A'}</TableCell>}
                      {columnVisibility.forbidden_goods_types && <TableCell>{loc.forbidden_goods_types?.join(', ') || 'N/A'}</TableCell>}
                      {columnVisibility.created_by && <TableCell>{loc.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(loc.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell><Button variant="ghost" size="icon" onClick={() => handleEdit(loc)} aria-label="Edit"><Edit className="h-4 w-4" /></Button></TableCell>}
                    </TableRow>
                  ))
                )}
            </TableBody>
          </Table>
        </CardContent>
        {totalPages > 0 && (
            <CardFooter className="flex items-center justify-between p-4 border-t">
                <div className="text-sm text-gray-500">
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredLocations.length)}</strong> of <strong>{filteredLocations.length}</strong> records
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
      
      {isDialogOpen && currentLocation && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Location' : 'Add New Location'}</DialogTitle>
                    <DialogDescription>Manage location details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="wh_code" required>Warehouse</Label>
                    <Select id="wh_code" value={currentLocation.wh_code} onChange={(e) => setCurrentLocation({...currentLocation, wh_code: e.target.value})} disabled={isEditing}>
                        {warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="loc_code" required>Location Code</Label>
                      <Input id="loc_code" value={currentLocation.loc_code || ''} onChange={(e) => setCurrentLocation({...currentLocation, loc_code: e.target.value.toUpperCase()})} disabled={isEditing} maxLength={50} />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="loc_name" required>Location Name</Label>
                      <Input id="loc_name" value={currentLocation.loc_name || ''} onChange={(e) => setCurrentLocation({...currentLocation, loc_name: e.target.value})} maxLength={255} />
                  </div>
                   <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentLocation.status} onChange={(e) => setCurrentLocation({...currentLocation, status: e.target.value as LocationStatus})}>
                        {LOCATION_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                   <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="allowed_goods_types">Allowed Types</Label>
                      <MultiSelect 
                        options={allowedTypeOptions}
                        selected={currentLocation.allowed_goods_types || []}
                        onChange={(selected) => setCurrentLocation({...currentLocation, allowed_goods_types: selected })}
                        placeholder="Select allowed goods types..."
                      />
                  </div>
                   <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="forbidden_goods_types">Forbidden Types</Label>
                      <MultiSelect 
                        options={forbiddenTypeOptions}
                        selected={currentLocation.forbidden_goods_types || []}
                        onChange={(selected) => setCurrentLocation({...currentLocation, forbidden_goods_types: selected })}
                        placeholder="Select forbidden goods types..."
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

export default LocationsPage;