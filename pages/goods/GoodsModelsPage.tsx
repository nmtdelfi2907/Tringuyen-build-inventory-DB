import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ModelGoodsWithDetails, ModelGoodsStatus, getModelGoods, addModelGoods, updateModelGoods, ModelGoodsInsert, ModelGoodsUpdate, ModelGoods, ModelGoodsTrackingType } from '../../lib/supabase/modelGoods';
import { GoodsType, getGoodsTypes } from '../../lib/supabase/goodsType';
import { Uom, getUoms } from '../../lib/supabase/uom';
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

const MODEL_GOODS_STATUSES: ModelGoodsStatus[] = ['Active', 'Inactive'];
const TRACKING_TYPES: ModelGoodsTrackingType[] = ['Serial', 'Lot', 'None'];
const ITEMS_PER_PAGE = 10;

interface Filters {
  searchTerm: string;
  status: ModelGoodsStatus | 'All';
  goods_type_code: string | 'All';
}

type ModelGoodsColumn = keyof ModelGoodsWithDetails | 'actions' | 'goods_type_name' | 'uom_name';

const COLUMN_CONFIG: Record<ModelGoodsColumn, { label: string, defaultVisible: boolean }> = {
    model_code: { label: 'Model Code', defaultVisible: true },
    model_name: { label: 'Model Name', defaultVisible: true },
    description: { label: 'Description', defaultVisible: false },
    goods_type_code: { label: 'Goods Type Code', defaultVisible: false },
    goods_type_name: { label: 'Goods Type', defaultVisible: true },
    uom_code: { label: 'Base UoM Code', defaultVisible: false },
    uom_name: { label: 'Base UoM', defaultVisible: true },
    tracking_type: { label: 'Tracking', defaultVisible: true },
    status: { label: 'Status', defaultVisible: true },
    created_by: { label: 'Created By', defaultVisible: false },
    created_at: { label: 'Created At', defaultVisible: false },
    actions: { label: 'Actions', defaultVisible: true },
    mdm_goods_type: { label: 'Goods Type Details', defaultVisible: false },
    uom_unit_of_measure: { label: 'UoM Details', defaultVisible: false },
};

const GoodsModelsPage: React.FC = () => {
  const [modelGoods, setModelGoods] = useState<ModelGoodsWithDetails[]>([]);
  const [goodsTypes, setGoodsTypes] = useState<GoodsType[]>([]);
  const [uoms, setUoms] = useState<Uom[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentModelGoods, setCurrentModelGoods] = useState<Partial<ModelGoods> | null>(null);
  const [filters, setFilters] = useState<Filters>({ searchTerm: '', status: 'All', goods_type_code: 'All' });
  const [currentPage, setCurrentPage] = useState(1);
  
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>(
    Object.keys(COLUMN_CONFIG).reduce((acc, key) => ({ ...acc, [key]: COLUMN_CONFIG[key as ModelGoodsColumn].defaultVisible }), {})
  );

  const { showToast } = useToast();

  const baseUoms = useMemo(() => uoms.filter(u => u.uom_role === 'Base'), [uoms]);

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [modelGoodsData, goodsTypesData, uomsData] = await Promise.all([
          getModelGoods(),
          getGoodsTypes(),
          getUoms()
      ]);
      setModelGoods(modelGoodsData);
      setGoodsTypes(goodsTypesData.filter(gt => gt.status === 'Active'));
      setUoms(uomsData);
    } catch (err: unknown) {
      console.error("Error fetching data:", err);
      let errorMessage = "An unknown error occurred while fetching data.";
      if (err instanceof Error) {
        errorMessage = err.message;
      }
      setError(errorMessage);
      showToast(`Error: ${errorMessage}`, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredModelGoods = useMemo(() => {
    const lowercasedSearchTerm = filters.searchTerm.toLowerCase();
    return modelGoods.filter(mg => 
      (mg.model_code.toLowerCase().includes(lowercasedSearchTerm) ||
       mg.model_name.toLowerCase().includes(lowercasedSearchTerm)) &&
      (filters.status === 'All' || mg.status === filters.status) &&
      (filters.goods_type_code === 'All' || mg.goods_type_code === filters.goods_type_code)
    );
  }, [modelGoods, filters]);

  const totalPages = Math.ceil(filteredModelGoods.length / ITEMS_PER_PAGE);
  const paginatedModelGoods = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredModelGoods.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredModelGoods, currentPage]);

  const handleFilterChange = (filterName: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
    setCurrentPage(1);
  };

  const handleAddNew = () => {
    setCurrentModelGoods({ 
        model_code: '', 
        model_name: '', 
        description: '', 
        goods_type_code: goodsTypes[0]?.goods_type_code || '',
        uom_code: baseUoms[0]?.uom_code || '',
        tracking_type: 'None',
        status: 'Active', 
        created_by: 'admin' 
    });
    setIsEditing(false);
    setIsDialogOpen(true);
  };

  const handleEdit = (model: ModelGoodsWithDetails) => {
    setCurrentModelGoods(model);
    setIsEditing(true);
    setIsDialogOpen(true);
  };

  const handleDialogSave = async () => {
    if (!currentModelGoods) return;

    const { model_code, model_name, goods_type_code, uom_code, tracking_type } = currentModelGoods;
    if (!model_code || !model_name || !goods_type_code || !uom_code || !tracking_type) {
        showToast('Model Code, Name, Goods Type, Base UoM, and Tracking Type are required.', 'error');
        return;
    }

    try {
        if (isEditing) {
            const updatePayload: ModelGoodsUpdate = {
                model_name: currentModelGoods.model_name!,
                description: currentModelGoods.description,
                goods_type_code: currentModelGoods.goods_type_code!,
                uom_code: currentModelGoods.uom_code!,
                tracking_type: currentModelGoods.tracking_type!,
                status: currentModelGoods.status!,
            };
            await updateModelGoods(model_code, updatePayload);
            showToast('Model Goods updated successfully!', 'success');
        } else {
            await addModelGoods(currentModelGoods as ModelGoodsInsert);
            showToast('Model Goods added successfully!', 'success');
        }
        setIsDialogOpen(false);
        setCurrentModelGoods(null);
        fetchData();
    } catch (err: unknown) {
        let errorMessage = 'An unknown error occurred.';
        if (err instanceof Error) errorMessage = err.message;
        
        const action = isEditing ? 'updating' : 'adding';
        showToast(`Error ${action} Model Goods: ${errorMessage}`, 'error');
    }
  };

  const handleExportCSV = () => {
    const visibleColumns = Object.entries(columnVisibility)
        .filter(([key, visible]) => visible && !['actions', 'mdm_goods_type', 'uom_unit_of_measure'].includes(key))
        .map(([key]) => key);

    const headers = visibleColumns.map(key => COLUMN_CONFIG[key as ModelGoodsColumn].label).join(',');
    
    const rows = filteredModelGoods.map(mg => 
      visibleColumns.map(key => {
        let value: any;
        if (key === 'goods_type_name') value = mg.mdm_goods_type?.goods_type_name || mg.goods_type_code;
        else if (key === 'uom_name') value = mg.uom_unit_of_measure?.uom_name || mg.uom_code;
        else value = mg[key as keyof ModelGoodsWithDetails];

        const stringValue = value === null || value === undefined ? '' : String(value);
        return `"${stringValue.replace(/"/g, '""')}"`;
      }).join(',')
    ).join('\n');

    const csvContent = `data:text/csv;charset=utf-8,${headers}\n${rows}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'model_goods_export.csv');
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
          <h1 className="text-2xl font-bold">Manage Goods Models (SKU)</h1>
          <p className="text-sm text-gray-500">Manage the SKU-level master data for your inventory.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline">Columns <ChevronDown className="ml-2 h-4 w-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {Object.entries(COLUMN_CONFIG)
                        .filter(([key]) => !['mdm_goods_type', 'uom_unit_of_measure'].includes(key))
                        .map(([key, { label }]) => (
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
              placeholder="Filter by Model Code or Name..." 
              value={filters.searchTerm} 
              onChange={e => handleFilterChange('searchTerm', e.target.value)}
            />
            <Select value={filters.goods_type_code} onChange={e => handleFilterChange('goods_type_code', e.target.value)}>
                <option value="All">All Goods Types</option>
                {goodsTypes.map(gt => <option key={gt.goods_type_code} value={gt.goods_type_code}>{gt.goods_type_name}</option>)}
            </Select>
            <Select value={filters.status} onChange={e => handleFilterChange('status', e.target.value)}>
                <option value="All">All Statuses</option>
                {MODEL_GOODS_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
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
                : paginatedModelGoods.length === 0 ? (<TableRow><TableCell colSpan={getVisibleColSpan()} className="text-center">No Model Goods found.</TableCell></TableRow>) 
                : (
                  paginatedModelGoods.map((mg) => (
                    <TableRow key={mg.model_code} onDoubleClick={() => handleEdit(mg)} className="cursor-pointer">
                      {columnVisibility.model_code && <TableCell className="font-medium">{mg.model_code}</TableCell>}
                      {columnVisibility.model_name && <TableCell>{mg.model_name}</TableCell>}
                      {columnVisibility.description && <TableCell className="max-w-xs truncate">{mg.description || 'N/A'}</TableCell>}
                      {columnVisibility.goods_type_code && <TableCell>{mg.goods_type_code}</TableCell>}
                      {columnVisibility.goods_type_name && <TableCell>{mg.mdm_goods_type?.goods_type_name || 'N/A'}</TableCell>}
                      {columnVisibility.uom_code && <TableCell>{mg.uom_code}</TableCell>}
                      {columnVisibility.uom_name && <TableCell>{mg.uom_unit_of_measure?.uom_name || 'N/A'}</TableCell>}
                      {columnVisibility.tracking_type && <TableCell>{mg.tracking_type}</TableCell>}
                      {columnVisibility.status && <TableCell><Badge variant={mg.status === 'Active' ? 'success' : 'destructive'}>{mg.status}</Badge></TableCell>}
                      {columnVisibility.created_by && <TableCell>{mg.created_by}</TableCell>}
                      {columnVisibility.created_at && <TableCell>{new Date(mg.created_at).toLocaleString()}</TableCell>}
                      {columnVisibility.actions && <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(mg)} aria-label="Edit"><Edit className="h-4 w-4" /></Button>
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
                    Showing <strong>{((currentPage - 1) * ITEMS_PER_PAGE) + 1}</strong> to <strong>{Math.min(currentPage * ITEMS_PER_PAGE, filteredModelGoods.length)}</strong> of <strong>{filteredModelGoods.length}</strong> records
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
      
      {isDialogOpen && currentModelGoods && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{isEditing ? 'Edit Model Goods' : 'Add New Model Goods'}</DialogTitle>
                    <DialogDescription>Manage Model Goods (SKU) details. Click save when you're done.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-2">
                      <Label htmlFor="model_code" required>Code</Label>
                      <Input id="model_code" value={currentModelGoods.model_code || ''} 
                             onChange={(e) => setCurrentModelGoods({...currentModelGoods, model_code: e.target.value.toUpperCase()})} 
                             disabled={isEditing}
                             maxLength={50}
                      />
                  </div>
                  <div className="space-y-2">
                      <Label htmlFor="model_name" required>Name</Label>
                      <Input id="model_name" value={currentModelGoods.model_name || ''} 
                             onChange={(e) => setCurrentModelGoods({...currentModelGoods, model_name: e.target.value})} 
                             maxLength={255}
                      />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="goods_type_code" required>Goods Type</Label>
                    <Select id="goods_type_code" value={currentModelGoods.goods_type_code} onChange={(e) => setCurrentModelGoods({...currentModelGoods, goods_type_code: e.target.value})}>
                        {goodsTypes.map(gt => <option key={gt.goods_type_code} value={gt.goods_type_code}>{gt.goods_type_name}</option>)}
                    </Select>
                  </div>
                   <div className="space-y-2">
                    <Label htmlFor="uom_code" required>Base UoM</Label>
                    <Select id="uom_code" value={currentModelGoods.uom_code} onChange={(e) => setCurrentModelGoods({...currentModelGoods, uom_code: e.target.value})}>
                        {baseUoms.map(bu => <option key={bu.uom_code} value={bu.uom_code}>{bu.uom_name}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tracking_type" required>Tracking Type</Label>
                    <Select id="tracking_type" value={currentModelGoods.tracking_type} onChange={(e) => setCurrentModelGoods({...currentModelGoods, tracking_type: e.target.value as ModelGoodsTrackingType})}>
                        {TRACKING_TYPES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status" required>Status</Label>
                    <Select id="status" value={currentModelGoods.status} onChange={(e) => setCurrentModelGoods({...currentModelGoods, status: e.target.value as ModelGoodsStatus})}>
                        {MODEL_GOODS_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea id="description" value={currentModelGoods.description || ''} 
                                onChange={(e) => setCurrentModelGoods({...currentModelGoods, description: e.target.value})} 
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

export default GoodsModelsPage;