import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FullGoodsTransfer, GoodsTransferHeader, GoodsTransferLine, GoodsTransferLineWithDetails } from '../../../lib/supabase/goodsTransfer';
import { Warehouse, getWarehouses } from '../../../lib/supabase/warehouse';
import { getModelsWithStock, ModelGoodsWithDetails, getActiveModelGoods } from '../../../lib/supabase/modelGoods';
import { getAggregatedOnhand, AggregatedOnhandRecord } from '../../../lib/supabase/onhand';
import { useToast } from '../../../contexts/ToastContext';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../../components/ui/table';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Label } from '../../../components/ui/label';
import { ArrowLeft, PlusCircle, Save, Trash2, Zap } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { v4 as uuidv4 } from 'uuid';

interface EditViewProps {
  transfer: FullGoodsTransfer;
  onSave: (transfer: FullGoodsTransfer, newStatus: 'Draft' | 'Created') => void;
}

const GoodsTransferEditView: React.FC<EditViewProps> = ({ transfer, onSave }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [currentTransfer, setCurrentTransfer] = useState<FullGoodsTransfer>(transfer);
  const [masterData, setMasterData] = useState({
    warehouses: [] as Warehouse[],
    models: [] as ModelGoodsWithDetails[],
  });
  const [allModels, setAllModels] = useState<ModelGoodsWithDetails[]>([]);
  const [onhandStock, setOnhandStock] = useState<AggregatedOnhandRecord[]>([]);
  const [isLoadingMaster, setIsLoadingMaster] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchInitialMasterData = useCallback(async () => {
    try {
      const [warehouses, models] = await Promise.all([
        getWarehouses(),
        getActiveModelGoods(),
      ]);
      setMasterData(prev => ({ ...prev, warehouses: warehouses.filter(w => w.status === 'Active') }));
      setAllModels(models);
    } catch (err) {
      showToast('Failed to load master data.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    fetchInitialMasterData();
  }, [fetchInitialMasterData]);

  useEffect(() => {
    const fetchModelsForWarehouse = async () => {
      const whCode = currentTransfer.header.source_wh_code;
      if (whCode) {
        setIsLoadingMaster(true);
        try {
          const [modelsWithStock, onhandData] = await Promise.all([
            getModelsWithStock(whCode),
            getAggregatedOnhand({ wh_code: whCode })
          ]);
          setOnhandStock(onhandData);
          
          const modelsWithStockCodes = modelsWithStock.map(m => m.model_code);
          const filteredModels = allModels.filter(m => modelsWithStockCodes.includes(m.model_code));
          setMasterData(prev => ({...prev, models: filteredModels}));

          const validModelCodes = new Set(filteredModels.map(m => m.model_code));
          if (currentTransfer.lines.some(line => line.model_code && !validModelCodes.has(line.model_code))) {
              showToast('Some lines were reset as items are not in stock at the new source warehouse.', 'info');
              setCurrentTransfer(prev => ({ ...prev, lines: [] }));
          }

        } catch (err) {
          showToast('Failed to load models for the selected warehouse.', 'error');
        } finally {
          setIsLoadingMaster(false);
        }
      } else {
        setMasterData(prev => ({ ...prev, models: [] }));
        setOnhandStock([]);
        setCurrentTransfer(prev => ({ ...prev, lines: [] }));
      }
    };
    if (allModels.length > 0) {
        fetchModelsForWarehouse();
    }
  }, [currentTransfer.header.source_wh_code, allModels, showToast]);


  const handleHeaderChange = (field: keyof GoodsTransferHeader, value: any) => {
    setCurrentTransfer(prev => ({ ...prev, header: { ...prev.header, [field]: value }}));
  };

  const handleLineChange = (id: string, field: keyof GoodsTransferLine, value: any) => {
    const newLines = currentTransfer.lines.map(line => {
        if(line.id === id) {
            const updatedLine = { ...line, [field]: value };
            if (field === 'model_code') {
                const model = allModels.find(m => m.model_code === value);
                updatedLine.uom_code = model?.uom_code || '';
                updatedLine.mdm_model_goods = model || null;
            }
            return updatedLine;
        }
        return line;
    })
    setCurrentTransfer(prev => ({ ...prev, lines: newLines as GoodsTransferLineWithDetails[] }));
  };
  
  const addLine = () => {
    const newLine: GoodsTransferLineWithDetails = {
        id: uuidv4(),
        header_id: currentTransfer.header.id,
        line_no: currentTransfer.lines.length > 0 ? Math.max(...currentTransfer.lines.map(l => l.line_no)) + 1 : 1,
        model_code: '', uom_code: '', qty_planned: 1, qty_received: 0, qty_transferred: 0,
        mdm_model_goods: null,
    };
    setCurrentTransfer(prev => ({...prev, lines: [...prev.lines, newLine]}));
  };
  
  const removeLine = (id: string) => {
    setCurrentTransfer(prev => ({...prev, lines: prev.lines.filter(l => l.id !== id)}));
  };

  const validateAndSave = async (status: 'Draft' | 'Created') => {
    const { header, lines } = currentTransfer;
    if (!header.source_wh_code || !header.destination_wh_code) {
        showToast('Source and Destination Warehouses are required.', 'error'); return;
    }
    if (header.source_wh_code === header.destination_wh_code) {
        showToast('Source and Destination Warehouses cannot be the same.', 'error'); return;
    }
    if (status === 'Created' && lines.length === 0) {
        showToast('At least one line item is required to create a transfer.', 'error'); return;
    }
    for(const line of lines) {
        if (!line.model_code || line.qty_planned <= 0) {
            showToast(`Line ${line.line_no} is incomplete. Check Model and ensure Planned Qty > 0.`, 'error'); return;
        }
        if (status === 'Created') {
            const stockInfo = onhandStock.find(s => s.model_code === line.model_code);
            if (line.qty_planned > (stockInfo?.qty_available ?? 0)) {
                showToast(`Line ${line.line_no}: Planned Qty (${line.qty_planned}) exceeds available stock (${stockInfo?.qty_available ?? 0}).`, 'error');
                return;
            }
        }
    }
    setIsSaving(true);
    try {
        await onSave(currentTransfer, status);
    } catch(e) { /* error toast handled by parent */ }
    finally { setIsSaving(false); }
  }

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
            <div>
                <h1 className="text-2xl font-bold">{currentTransfer.header.id ? 'Edit Goods Transfer' : 'Create Goods Transfer'}<Badge variant="outline" className="ml-3 align-middle">{currentTransfer.header.status}</Badge></h1>
                <p className="text-sm text-gray-500">Define the details for the inter-warehouse transfer.</p>
            </div>
        </div>
      
      <Card>
        <CardHeader><CardTitle>Header Information</CardTitle></CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div className="space-y-2"><Label htmlFor="transfer_type" required>Transfer Type</Label><Select id="transfer_type" value={currentTransfer.header.transfer_type} onChange={e => handleHeaderChange('transfer_type', e.target.value)}><option value="Internal">Internal</option><option value="Return">Return</option><option value="Other">Other</option></Select></div>
                 <div className="space-y-2"><Label htmlFor="source_wh_code" required>Source Warehouse</Label><Select id="source_wh_code" value={currentTransfer.header.source_wh_code} onChange={e => handleHeaderChange('source_wh_code', e.target.value)}><option value="">Select Source</option>{masterData.warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}</Select></div>
                 <div className="space-y-2"><Label htmlFor="destination_wh_code" required>Destination Warehouse</Label><Select id="destination_wh_code" value={currentTransfer.header.destination_wh_code} onChange={e => handleHeaderChange('destination_wh_code', e.target.value)}><option value="">Select Destination</option>{masterData.warehouses.filter(w => w.wh_code !== currentTransfer.header.source_wh_code).map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}</Select></div>
            </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <div className="flex justify-between items-center">
                <CardTitle>Line Items</CardTitle>
                <Button size="sm" onClick={addLine} disabled={!currentTransfer.header.source_wh_code || isLoadingMaster}><PlusCircle className="mr-2 h-4 w-4"/> Add Line</Button>
            </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Model (SKU)</TableHead>
                    <TableHead>Tracking</TableHead>
                    <TableHead>Qty Available</TableHead>
                    <TableHead>Qty Planned</TableHead>
                    <TableHead>Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {currentTransfer.lines.length > 0 ? currentTransfer.lines.map((line) => {
                    const availableModels = masterData.models.filter(model => !currentTransfer.lines.some(l => l.id !== line.id && l.model_code === model.model_code));
                    const modelInfo = allModels.find(m => m.model_code === line.model_code);
                    const stockInfo = onhandStock.find(s => s.model_code === line.model_code);

                    return (
                        <TableRow key={line.id}>
                            <TableCell>{line.line_no}</TableCell>
                            <TableCell>
                                <Select value={line.model_code} onChange={e => handleLineChange(line.id, 'model_code', e.target.value)}>
                                    <option value="">Select Model</option>
                                    {availableModels.map(m => <option key={m.model_code} value={m.model_code}>{`${m.model_name} (${m.model_code})`}</option>)}
                                </Select>
                            </TableCell>
                             <TableCell>
                                <Input value={modelInfo?.tracking_type || 'N/A'} disabled />
                            </TableCell>
                            <TableCell>
                                <Input value={stockInfo?.qty_available ?? 'N/A'} disabled className="text-green-600 font-semibold" />
                            </TableCell>
                            <TableCell>
                                <Input 
                                    type="number" 
                                    value={line.qty_planned} 
                                    onChange={e => handleLineChange(line.id, 'qty_planned', Number(e.target.value))} 
                                    min="1"
                                    max={stockInfo?.qty_available}
                                />
                            </TableCell>
                            <TableCell>
                                <Button variant="ghost" size="icon" onClick={() => removeLine(line.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                            </TableCell>
                        </TableRow>
                    );
                }) : <TableRow><TableCell colSpan={6} className="text-center h-24">{!currentTransfer.header.source_wh_code ? "Select a source warehouse to add items." : "No items added."}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 bg-gray-100/80 dark:bg-gray-800/80 backdrop-blur-sm py-4 px-6 flex justify-end gap-2 rounded-t-lg -mx-4 -mb-6 md:-mx-8 md:-mb-8">
        <Button variant="primary" onClick={() => validateAndSave('Draft')} disabled={isSaving}><Save className="mr-2 h-4 w-4"/> Save</Button>
        <Button variant="info" onClick={() => validateAndSave('Created')} disabled={isSaving}><Zap className="mr-2 h-4 w-4"/>Create</Button>
      </div>
    </div>
  );
};

export default GoodsTransferEditView;