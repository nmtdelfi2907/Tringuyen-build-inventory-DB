import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FullInventoryCount,
    InventoryCountHeader,
    InventoryCountLine,
    InventoryCountLineWithDetails,
    previewInventoryOnhand,
    InventoryCountType,
    InventoryCountScopeType,
} from '../../../lib/supabase/inventoryCount';
import { Warehouse, getWarehouses } from '../../../lib/supabase/warehouse';
import { getLocationsWithStock, getLocationsForModel } from '../../../lib/supabase/location';
import { getModelsWithStock, getActiveModelGoods, ModelGoodsWithDetails } from '../../../lib/supabase/modelGoods';
import { useToast } from '../../../contexts/ToastContext';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../../components/ui/table';
import { Select } from '../../../components/ui/select';
import { Label } from '../../../components/ui/label';
import { ArrowLeft, Save, Zap, PlusCircle, Trash2, AlertTriangle, Import } from 'lucide-react';
import { Textarea } from '../../../components/ui/textarea';
import { MultiSelect, MultiSelectOption } from '../../../components/ui/multi-select';
import { Skeleton } from '../../../components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Badge } from '../../../components/ui/badge';
import { v4 as uuidv4 } from 'uuid';

interface EditViewProps {
  existingCount: FullInventoryCount;
  onSave: (header: Partial<InventoryCountHeader>, lines: Partial<InventoryCountLine>[], action: 'save' | 'snapshot') => Promise<void>;
}

const InventoryCountEditView: React.FC<EditViewProps> = ({ existingCount, onSave }) => {
    const navigate = useNavigate();
    const { showToast } = useToast();

    const [count, setCount] = useState<FullInventoryCount>(existingCount);
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    
    const [showOverwriteConfirm, setShowOverwriteConfirm] = useState(false);

    const [masterData, setMasterData] = useState<{
        warehouses: Warehouse[];
        scopeLocations: MultiSelectOption[];
        scopeModels: MultiSelectOption[];
        allActiveModels: ModelGoodsWithDetails[];
    }>({ warehouses: [], scopeLocations: [], scopeModels: [], allActiveModels: [] });

    const fetchInitialMasterData = useCallback(async () => {
        setIsLoading(true);
        try {
            const [warehouses, allModels] = await Promise.all([
                getWarehouses(),
                getActiveModelGoods()
            ]);
            setMasterData(prev => ({ 
                ...prev, 
                warehouses: warehouses.filter(w => w.status === 'Active'),
                allActiveModels: allModels
            }));
        } catch (err) {
            showToast('Failed to load initial master data.', 'error');
        } finally {
            setIsLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchInitialMasterData();
    }, [fetchInitialMasterData]);

    useEffect(() => {
        const whCode = count.header.wh_code;
        if (!whCode) {
            setMasterData(prev => ({ ...prev, scopeLocations: [], scopeModels: [] }));
            return;
        }

        const fetchWarehouseSpecificData = async () => {
            setIsLoading(true);
            try {
                const [locationsWithStockData, modelsWithStockData] = await Promise.all([
                    getLocationsWithStock(whCode),
                    getModelsWithStock(whCode),
                ]);
                setMasterData(prev => ({
                    ...prev,
                    scopeLocations: locationsWithStockData.map(l => ({ value: l.loc_code, label: l.loc_name || l.loc_code })),
                    scopeModels: modelsWithStockData.map(m => ({ value: m.model_code, label: `${m.model_name} (${m.model_code})` })),
                }));
            } catch (err) {
                showToast(err instanceof Error ? err.message : 'Failed to load scope options for warehouse.', 'error');
            } finally {
                setIsLoading(false);
            }
        };

        fetchWarehouseSpecificData();
    }, [count.header.wh_code, showToast]);
    
    useEffect(() => {
        // Ensure all lines have a unique client-side ID for list rendering
        setCount(prev => ({
            ...prev,
            lines: prev.lines.map(line => ({ ...line, id: line.id && !line.id.startsWith('new-') ? line.id : uuidv4()}))
        }))
    }, []);

    const handleHeaderChange = (field: keyof InventoryCountHeader, value: any) => {
        setCount(prev => {
            const newHeader = { ...prev.header, [field]: value };
            const resetScopesAndLines = ['wh_code', 'count_type'].includes(field);

            if (resetScopesAndLines) {
                 newHeader.scope_location_ids = [];
                 newHeader.scope_model_ids = [];
                 return {...prev, header: newHeader, lines: []};
            }
            if (field === 'scope_type') {
                newHeader.scope_location_ids = [];
                newHeader.scope_model_ids = [];
            }
            if (field === 'count_type' && value === 'Full') {
                newHeader.scope_type = 'Warehouse';
            }
            return { ...prev, header: newHeader };
        });
    };
    
    const handleSyncOnhand = async () => {
        if (!count.header.wh_code) { showToast('Please select a warehouse first.', 'error'); return; }
        if (count.lines.length > 0) { setShowOverwriteConfirm(true); return; }
        await executeSync();
    };

    const executeSync = async () => {
        setIsSaving(true);
        try {
            const previewLines = await previewInventoryOnhand(
                count.header.wh_code,
                count.header.count_type === 'Cycle' && count.header.scope_type === 'Location' && count.header.scope_location_ids?.length ? count.header.scope_location_ids : null,
                count.header.count_type === 'Cycle' && count.header.scope_type === 'Model' && count.header.scope_model_ids?.length ? count.header.scope_model_ids : null
            );
            const linesWithIds = previewLines.map((line) => ({
                ...line, 
                id: uuidv4(),
                mdm_model_goods: null,
                ic_transactional_details: [],
                ic_snapshot_details: []
            }));
            setCount(prev => ({ ...prev, lines: linesWithIds as InventoryCountLineWithDetails[] }));
            showToast(`Synced ${previewLines.length} lines from on-hand stock.`, 'success');
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Failed to sync on-hand stock.', 'error');
        } finally {
            setIsSaving(false);
            setShowOverwriteConfirm(false);
        }
    };
    
    const handleAddLine = () => {
        const newLine: InventoryCountLineWithDetails = {
            id: uuidv4(), header_id: count.header.id,
            line_no: (count.lines.length > 0 ? Math.max(...count.lines.map(l => l.line_no)) : 0) + 1,
            model_code: '', loc_code: '', system_qty: 0, counted_qty: 0, diff_qty: 0,
            mdm_model_goods: null,
            ic_transactional_details: [],
            ic_snapshot_details: [],
        };
        setCount(prev => ({ ...prev, lines: [...prev.lines, newLine] }));
    };

    const handleLineChange = (id: string, field: keyof InventoryCountLine, value: any) => {
         const newLines = count.lines.map(line => {
            if (line.id === id) {
                const updatedLine = { ...line, [field]: value };
                if (field === 'model_code') {
                    const model = masterData.allActiveModels.find(m => m.model_code === value);
                    updatedLine.tracking_type = model?.tracking_type;
                    updatedLine.loc_code = ''; // Reset location when model changes
                }
                return updatedLine;
            }
            return line;
        });
        setCount(prev => ({ ...prev, lines: newLines }));
    };
    
    const handleRemoveLine = (id: string) => {
        setCount(prev => ({ ...prev, lines: prev.lines.filter(line => line.id !== id) }));
    };

    const handleAction = async (action: 'save' | 'snapshot') => {
        setIsSaving(true);
        try {
            await onSave(count.header, count.lines, action);
        } catch(e) { /* error is handled by parent */ }
        finally { setIsSaving(false); }
    }
    
    const modelsForManualAdd = useMemo(() => {
      const { scope_type, scope_model_ids } = count.header;
      if (scope_type === 'Model' && scope_model_ids?.length) {
        return masterData.allActiveModels.filter(m => scope_model_ids.includes(m.model_code));
      }
      return masterData.allActiveModels;
    }, [count.header, masterData.allActiveModels]);

    return (
        <div className="flex flex-col h-[calc(100vh-4rem)] bg-gray-50 dark:bg-gray-900">
            <div className="p-4 sm:p-6 border-b dark:border-gray-800 bg-white dark:bg-gray-950">
                 <div className="flex items-center gap-4">
                    <Button variant="outline" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
                    <div>
                        <h1 className="text-2xl font-bold">Edit Count Draft <Badge variant="outline" className="align-middle">{count.header.count_no}</Badge></h1>
                        <p className="text-sm text-gray-500">Define the scope, sync on-hand stock, then save or create a snapshot.</p>
                    </div>
                </div>
            </div>
            
            <div className="flex-grow overflow-y-auto p-4 sm:p-6 space-y-6">
                 <Card>
                    <CardHeader><CardTitle>Header Information</CardTitle><CardDescription>Select the general scope and rules for this count. Changes here will require a re-sync.</CardDescription></CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2"><Label htmlFor="wh_code" required>Warehouse</Label><Select id="wh_code" value={count.header.wh_code} onChange={e => handleHeaderChange('wh_code', e.target.value)}><option value="">Select Warehouse</option>{masterData.warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}</Select></div>
                            <div className="space-y-2"><Label htmlFor="count_type">Count Type</Label><Select id="count_type" value={count.header.count_type} onChange={e => handleHeaderChange('count_type', e.target.value as InventoryCountType)}><option value="Full">Full</option><option value="Cycle">Cycle</option></Select></div>
                            {count.header.count_type === 'Cycle' && <div className="space-y-2"><Label htmlFor="scope_type">Scope By</Label><Select id="scope_type" value={count.header.scope_type} onChange={e => handleHeaderChange('scope_type', e.target.value as InventoryCountScopeType)}><option value="Warehouse">All In-Stock Items</option><option value="Location">By Location</option><option value="Model">By Model</option></Select></div>}
                        </div>
                         {count.header.count_type === 'Cycle' && count.header.scope_type === 'Location' && <div className="space-y-2"><Label htmlFor="scope_locations">Scope Locations</Label><MultiSelect options={masterData.scopeLocations} selected={count.header.scope_location_ids || []} onChange={(s) => handleHeaderChange('scope_location_ids', s)} placeholder="Select specific locations (optional, defaults to all with stock)"/></div>}
                         {count.header.count_type === 'Cycle' && count.header.scope_type === 'Model' && <div className="space-y-2"><Label htmlFor="scope_models">Scope Models</Label><MultiSelect options={masterData.scopeModels} selected={count.header.scope_model_ids || []} onChange={(s) => handleHeaderChange('scope_model_ids', s)} placeholder="Select specific models..."/></div>}
                        <div className="space-y-2"><Label htmlFor="note">Notes</Label><Textarea id="note" placeholder="Optional notes about this count..." value={count.header.note || ''} onChange={e => handleHeaderChange('note', e.target.value)} /></div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Line Items</CardTitle>
                            <CardDescription>Items that will be included in the count. Use 'Sync Onhand' or 'Add Line' to populate.</CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                             <Button variant="outline" onClick={handleAddLine} disabled={!count.header.wh_code || isSaving}><PlusCircle className="mr-2 h-4 w-4"/>Add Line</Button>
                             <Button onClick={handleSyncOnhand} disabled={!count.header.wh_code || isSaving}>{isSaving ? 'Syncing...' : 'Sync Onhand'}</Button>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                             <TableHeader><TableRow><TableHead className="w-12">#</TableHead><TableHead>Model</TableHead><TableHead>Location</TableHead><TableHead>Tracking</TableHead><TableHead>Preview System Qty</TableHead><TableHead className="w-12"></TableHead></TableRow></TableHeader>
                            <TableBody>
                                {isLoading ? <TableRow><TableCell colSpan={6}><Skeleton className="h-24 w-full"/></TableCell></TableRow> :
                                count.lines.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center h-24">Define the count scope above and click 'Sync Onhand' or 'Add Line' to populate the items to be counted.</TableCell></TableRow> :
                                count.lines.map(line => (
                                    <EditableLineRow 
                                        key={line.id} 
                                        line={line}
                                        allLines={count.lines}
                                        availableModels={modelsForManualAdd}
                                        warehouseCode={count.header.wh_code}
                                        onLineChange={handleLineChange} 
                                        onRemoveLine={handleRemoveLine}
                                    />
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
            <div className="p-4 border-t dark:border-gray-800 bg-white dark:bg-gray-950 flex justify-end items-center gap-2 sticky bottom-0">
                <Button variant="primary" onClick={() => handleAction('save')} disabled={isSaving}><Save className="mr-2 h-4 w-4"/> Save</Button>
                <Button variant="info" onClick={() => handleAction('snapshot')} disabled={isSaving || count.lines.length === 0}><Zap className="mr-2 h-4 w-4"/> Snapshot</Button>
            </div>
            
             <Dialog open={showOverwriteConfirm} onOpenChange={setShowOverwriteConfirm}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2"><AlertTriangle className="text-yellow-500" /> Confirm Overwrite</DialogTitle>
                        <DialogDescription>Syncing from on-hand stock will replace all currently listed items. Are you sure you want to continue?</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setShowOverwriteConfirm(false)}>Cancel</Button>
                        <Button onClick={executeSync}>Yes, Overwrite</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

interface EditableLineRowProps {
    line: InventoryCountLineWithDetails;
    allLines: InventoryCountLine[];
    availableModels: ModelGoodsWithDetails[];
    warehouseCode: string;
    onLineChange: (id: string, field: keyof InventoryCountLine, value: any) => void;
    onRemoveLine: (id: string) => void;
}

const EditableLineRow: React.FC<EditableLineRowProps> = ({ line, allLines, availableModels, warehouseCode, onLineChange, onRemoveLine }) => {
    const [locationOptions, setLocationOptions] = useState<MultiSelectOption[]>([]);
    const [isLoadingLocations, setIsLoadingLocations] = useState(false);

    useEffect(() => {
        if (line.model_code && warehouseCode) {
            setIsLoadingLocations(true);
            getLocationsForModel(warehouseCode, line.model_code)
                .then(locations => {
                    const options = locations.map(l => ({ value: l.loc_code, label: `${l.loc_name} (${l.loc_code})` }));
                    setLocationOptions(options);
                })
                .catch(console.error)
                .finally(() => setIsLoadingLocations(false));
        } else {
            setLocationOptions([]);
        }
    }, [line.model_code, warehouseCode]);

    const filteredModels = useMemo(() => {
        return availableModels.filter(modelOption => {
            const isUsed = allLines.some(l => l.id !== line.id && l.model_code === modelOption.model_code && l.loc_code === line.loc_code);
            return !isUsed;
        });
    }, [availableModels, allLines, line.id, line.loc_code]);
    
    const filteredLocations = useMemo(() => {
        return locationOptions.filter(locOption => {
            const isUsed = allLines.some(l => l.id !== line.id && l.loc_code === locOption.value && l.model_code === line.model_code);
            return !isUsed;
        });
    }, [locationOptions, allLines, line.id, line.model_code]);
    
    return (
        <TableRow>
            <TableCell>{line.line_no}</TableCell>
            <TableCell>
                <Select value={line.model_code} onChange={(e) => onLineChange(line.id, 'model_code', e.target.value)}>
                    <option value="">Select Model...</option>
                    {filteredModels.map(m => <option key={m.model_code} value={m.model_code}>{`${m.model_name} (${m.model_code})`}</option>)}
                </Select>
            </TableCell>
            <TableCell>
                 <Select value={line.loc_code} onChange={(e) => onLineChange(line.id, 'loc_code', e.target.value)} disabled={!line.model_code || isLoadingLocations}>
                    <option value="">Select Location...</option>
                    {filteredLocations.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                </Select>
            </TableCell>
            <TableCell><Badge variant="outline">{line.tracking_type || 'N/A'}</Badge></TableCell>
            <TableCell>{line.system_qty}</TableCell>
            <TableCell><Button variant="ghost" size="icon" onClick={() => onRemoveLine(line.id)}><Trash2 className="h-4 w-4 text-red-500"/></Button></TableCell>
        </TableRow>
    )
}

export default InventoryCountEditView;