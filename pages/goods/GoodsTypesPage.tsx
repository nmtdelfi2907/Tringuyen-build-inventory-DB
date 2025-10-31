import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GoodsType, GoodsTypeStatus, getGoodsTypes, addGoodsType, updateGoodsType, GoodsTypeInsert, GoodsTypeUpdate } from '../../lib/supabase/goodsType';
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

const GOODS_TYPE_STATUSES: GoodsTypeStatus[] = ['Active', 'Inactive'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: GoodsTypeStatus | 'All';
}

type GoodsTypeColumn = keyof GoodsType | 'actions';

const COLUMN_CONFIG: Record<GoodsTypeColumn, { label: string, defaultVisible: boolean }> = {
    goods_type_code: { label: 'Code', defaultVisible: true },
    goods_type_name: { label: 'Name', defaultVisible: true },
    description: { label: 'Description', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
};

const GoodsTypesPage: React.FC = () => {
  const [goodsTypes, setGoodsTypes] = useState<GoodsType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentGoodsType, setCurrentGoodsType] = useState<Partial<GoodsType> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as GoodsTypeColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await getGoodsTypes();
      setGoodsTypes(data);
    } catch (err: unknown) {
      let errorMessage = "Failed to fetch goods types.";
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

  const filteredGoodsTypes = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return goodsTypes.filter(gt => 
      (gt.goods_type_code.toLowerCase().includes(lowercasedSearchTerm) ||
       gt.goods_type_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || gt.status === filters.status)
    );
  }, [goodsTypes, filters]);

  const totalPages = Math.ceil(filteredGoodsTypes.length / ITEMS_PER_PAGE);
  const paginatedGoodsTypes = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredGoodsTypes.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredGoodsTypes, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentGoodsType({ goods_type_code: '', goods_type_name: '', description: '', status: 'Active', created_by: 'admin' });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (goodsType: GoodsType) => {
    setCurrentGoodsType(goodsType);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentGoodsType) return;

    const { goods_type_code, goods_type_name } = currentGoodsType;
    if (!goods_type_code || !goods_type_name) {
        showToast('Goods Type Code and Name are required.', 'error');
        return;
    }

    try {
        if (isEditing) {
            const updatePayload: GoodsTypeUpdate = {
                goods_type_name: currentGoodsType.goods_type_name!,
                description: currentGoodsType.description,
                status: currentGoodsType.status!,
            };
            await updateGoodsType(goods_type_code, updatePayload);
            showToast('Goods Type updated successfully!', 'success');
        } else {
            await addGoodsType(currentGoodsType as GoodsTypeInsert);
            showToast('Goods Type added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentGoodsType(null);
        fetchData();
    } catch (err: unknown) {
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) errorMessage = err.message;
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} Goods Type: ${errorMessage}`, 'error');
    }
  };

  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([_, visible]) => visible && _ !== 'actions')
        .map(([key]) => key as keyof GoodsType);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as GoodsTypeColumn].label).join(',');
    
    const rows = filteredGoodsTypes.map(gt => 
      visibleColumns.map(key => {
        const value = gt[key] === null || gt[key] === undefined ? '' : String(gt[key]);
        return `"${value.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'goods_types_export.csv');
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
          <h1 className="text-2xl font-bold">Manage Goods Types</h1>
          <p className="text-sm text-gray-500">Manage the categorization layer for Model Goods (SKU).</p>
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
              className="md:col-span-2"
            />
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {GOODS_TYPE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                : paginatedGoodsTypes.length === 0 ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center">No Goods Types found.</TableCell></TableRow>) 
                : (
                  paginatedGoodsTypes.map((gt) => (
                    <TableRow key={gt.goods_type_code} onDoubleClick={() => handleEdit(gt)} className="cursor-pointer">
                      {columnVisibility.goods_type_code && <TableCell className="font-medium">{gt.goods_type_code}</TableCell>}
                      {columnVisibility.goods_type_name && <TableCell>{gt.goods_type_name}</TableCell>}
                      {columnVisibility.description && <TableCell className="max-w-xs truncate">{gt.description || 'N/A'}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={gt.status === 'Active' ? 'success' : 'destructive'}>{gt.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{gt.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(gt.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(gt)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredGoodsTypes.length)}</strong> of <strong>{filteredGoodsTypes.length}</strong> records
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
      
      {isDialogOpen && currentGoodsType && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Goods Type' : 'Add New Goods Type'}</DialogTitle>
                    <DialogDescription>Manage Goods Type details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                      <Label htmlFor="goods_type_code" required>Code</Label>
                      <Input id="goods_type_code" value={currentGoodsType.goods_type_code || ''} 
                             onChange={(e) => setCurrentGoodsType({...currentGoodsType, goods_type_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                             maxLength={50}
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="goods_type_name" required>Name</Label>
                      <Input id="goods_type_name" value={currentGoodsType.goods_type_name || ''} 
                             onChange={(e) => setCurrentGoodsType({...currentGoodsType, goods_type_name: e.target.value})} 
                             maxLength={255}
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentGoodsType.status} onChange={(e) => setCurrentGoodsType({...currentGoodsType, status: e.target.value as GoodsTypeStatus})}>
                        {GOODS_TYPE_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea id="description" value={currentGoodsType.description || ''} 
                                onChange={(e) => setCurrentGoodsType({...currentGoodsType, description: e.target.value})} 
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

export default GoodsTypesPage;