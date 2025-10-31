import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FullGoodsIssue, GoodsIssueHeader, GoodsIssueLineWithDetails, GoodsIssueDetail, GoodsIssueType, GoodsIssueMode } from '../../../lib/supabase/goodsIssue';
import { Warehouse, getWarehouses } from '../../../lib/supabase/warehouse';
import { Partner, getPartners } from '../../../lib/supabase/partner';
import { ModelGoodsWithDetails, getModelGoods, getModelsWithStock } from '../../../lib/supabase/modelGoods';
import { getAggregatedOnhand, AggregatedOnhandRecord } from '../../../lib/supabase/onhand'; // Import onhand functions
import { useToast } from '../../../contexts/ToastContext';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../../components/ui/table';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Label } from '../../../components/ui/label';
import { ArrowLeft, PlusCircle, Save, Trash2, Edit, Download, Import } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import GoodsIssueDetailPopup from './GoodsIssueDetailPopup';
import { Textarea } from '../../../components/ui/textarea';

interface EditViewProps {
  issue: FullGoodsIssue;
  onSave: (issue: FullGoodsIssue, newStatus: 'Draft' | 'Created') => void;
}

const GoodsIssueEditView: React.FC<EditViewProps> = ({ issue, onSave }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [currentIssue, setCurrentIssue] = useState<FullGoodsIssue>(issue);
  const [allModels, setAllModels] = useState<ModelGoodsWithDetails[]>([]);
  const [masterData, setMasterData] = useState({
    warehouses: [] as Warehouse[],
    partners: [] as Partner[],
    models: [] as ModelGoodsWithDetails[] // This will be the filtered list
  });
  const [onhandStock, setOnhandStock] = useState<AggregatedOnhandRecord[]>([]); // State for available stock
  const [isLoadingMaster, setIsLoadingMaster] = useState(true);
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [editingLineIndex, setEditingLineIndex] = useState<number | null>(null);

  const fetchMasterData = useCallback(async () => {
    try {
      const [warehouses, partners, models] = await Promise.all([getWarehouses(), getPartners(), getModelGoods()]);
      setMasterData(prev => ({
          ...prev,
          warehouses: warehouses.filter(w => w.status === 'Active'),
          partners: partners.filter(p => p.status === 'Active'),
      }));
      setAllModels(models.filter(m => m.status === 'Active'));
    } catch (err) { showToast('Failed to load master data.', 'error'); } 
    finally { setIsLoadingMaster(false); }
  }, [showToast]);

  useEffect(() => { fetchMasterData(); }, [fetchMasterData]);

  // Effect to filter models and fetch stock based on selected warehouse
  useEffect(() => {
    const fetchDataForWarehouse = async () => {
        const whCode = currentIssue.header.source_wh_code;
        if (whCode && allModels.length > 0) {
            setIsLoadingMaster(true);
            try {
                // Fetch both models with stock and the detailed onhand numbers
                const [modelsWithStock, onhandData] = await Promise.all([
                    getModelsWithStock(whCode),
                    getAggregatedOnhand({ wh_code: whCode })
                ]);
                
                setOnhandStock(onhandData);

                const modelCodesWithStock = modelsWithStock.map(m => m.model_code);
                const filteredModels = allModels.filter(m => modelCodesWithStock.includes(m.model_code));
                setMasterData(prev => ({ ...prev, models: filteredModels }));

                // Reset lines that have a model not in the new valid list
                const validModelCodes = new Set(filteredModels.map(m => m.model_code));
                const linesNeedReset = currentIssue.lines.some(line => line.model_code && !validModelCodes.has(line.model_code));

                if (linesNeedReset) {
                    showToast('Some lines were reset because the items are not in stock at the new warehouse.', 'info');
                    const updatedLines = currentIssue.lines.map(line => 
                        validModelCodes.has(line.model_code) ? line : { ...line, model_code: '', uom_code: '', qty_planned: 0, details: [] }
                    );
                    setCurrentIssue(prev => ({ ...prev, lines: updatedLines }));
                }

            } catch (err) {
                showToast(err instanceof Error ? err.message : 'Could not filter models by stock.', 'error');
            } finally {
                setIsLoadingMaster(false);
            }
        } else {
            // If warehouse is cleared, clear the models dropdown, stock info, and lines
            setMasterData(prev => ({ ...prev, models: [] }));
            setOnhandStock([]);
            if (currentIssue.lines.length > 0) {
                 setCurrentIssue(prev => ({ ...prev, lines: [] }));
            }
        }
    };
    
    fetchDataForWarehouse();
  }, [currentIssue.header.source_wh_code, allModels, showToast]);


  const handleHeaderChange = (field: keyof GoodsIssueHeader, value: any) => {
    setCurrentIssue(prev => ({ ...prev, header: { ...prev.header, [field]: value }}));
    if (field === 'issue_mode') { // Reset lines if mode changes
        setCurrentIssue(prev => ({...prev, lines: []}));
    }
  };

  const handleLineChange = (index: number, field: keyof GoodsIssueLineWithDetails, value: any) => {
    const newLines = [...currentIssue.lines];
    const line = newLines[index] as any;
    
    if (field === 'qty_planned' && currentIssue.header.issue_mode === 'Detail') {
      return; // Do not allow manual editing of qty_planned in Detail mode
    }

    line[field] = value;
    if (field === 'model_code') {
        const selectedModel = masterData.models.find(m => m.model_code === value);
        if (selectedModel) {
            line.uom_code = selectedModel.uom_code;
            line.mdm_model_goods = selectedModel;
            line.details = []; // Reset details when model changes
            line.qty_planned = 0;
        } else {
            line.uom_code = '';
            line.mdm_model_goods = null;
            line.details = [];
            line.qty_planned = 0;
        }
    }
    setCurrentIssue(prev => ({ ...prev, lines: newLines }));
  };
  
  const addLine = () => {
    const newLine: GoodsIssueLineWithDetails = {
        id: `new-${Date.now()}`, header_id: currentIssue.header.id,
        line_no: currentIssue.lines.length > 0 ? Math.max(...currentIssue.lines.map(l => l.line_no)) + 1 : 1,
        model_code: '', uom_code: '', qty_planned: 0, qty_picked: 0,
        created_at: new Date().toISOString(), mdm_model_goods: null, details: [],
    };
    setCurrentIssue(prev => ({ ...prev, lines: [...prev.lines, newLine] }));
  };
  
  const removeLine = (id: string) => setCurrentIssue(prev => ({ ...prev, lines: prev.lines.filter(l => l.id !== id) }));
  
  const openDetailPopup = (index: number) => {
    if(!currentIssue.lines[index].model_code) {
        showToast("Please select a Model (SKU) for the line first.", "info");
        return;
    }
     if(!currentIssue.header.source_wh_code) {
        showToast("Please select a Source Warehouse first.", "info");
        return;
    }
    setEditingLineIndex(index);
    setIsPopupOpen(true);
  };

  const handleSaveDetails = (details: GoodsIssueDetail[]) => {
    if (editingLineIndex === null) return;
    const newLines = [...currentIssue.lines];
    const updatedLine = newLines[editingLineIndex];
    updatedLine.details = details;
    updatedLine.qty_planned = details.reduce((sum, d) => sum + d.qty_planned, 0);
    setCurrentIssue(prev => ({ ...prev, lines: newLines }));
    setEditingLineIndex(null);
    setIsPopupOpen(false);
  };

  const validateAndSave = (status: 'Draft' | 'Created') => {
    const { header, lines } = currentIssue;
    if (!header.source_wh_code) { showToast('Source Warehouse is a mandatory field.', 'error'); return; }
    if (header.issue_type === 'Transfer' && !header.destination_wh_code) { showToast('Destination Warehouse is required for Transfers.', 'error'); return; }
    if (status === 'Created' && lines.length === 0) { showToast('At least one line item is required to create a Goods Issue.', 'error'); return; }
    for(const line of lines) {
        if (!line.model_code || (status === 'Created' && line.qty_planned <= 0)) { 
            showToast(`Line ${line.line_no} is incomplete. Check Model and ensure Planned Qty > 0 for 'Created' status.`, 'error'); return; 
        }
        const stockInfo = onhandStock.find(s => s.model_code === line.model_code);
        if (status === 'Created' && (line.qty_planned > (stockInfo?.qty_available ?? 0))) {
            showToast(`Line ${line.line_no}: Planned quantity (${line.qty_planned}) exceeds available stock (${stockInfo?.qty_available ?? 0}).`, 'error'); return;
        }
    }
    onSave(currentIssue, status);
  }

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
            <div>
                <h1 className="text-2xl font-bold">{currentIssue.header.id ? 'Edit Goods Issue' : 'Create Goods Issue'}<Badge variant="outline" className="ml-3 align-middle">{currentIssue.header.status}</Badge></h1>
                <p className="text-sm text-gray-500">Fill in the details for the outgoing shipment.</p>
            </div>
        </div>
      
      <Card>
        <CardHeader><CardTitle>Header Information</CardTitle></CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                 <div className="space-y-2"><Label htmlFor="issue_mode" required>Issue Mode</Label><Select id="issue_mode" value={currentIssue.header.issue_mode} onChange={e => handleHeaderChange('issue_mode', e.target.value as GoodsIssueMode)}><option value="Summary">Summary</option><option value="Detail">Detail</option></Select></div>
                 <div className="space-y-2"><Label htmlFor="issue_type" required>Issue Type</Label><Select id="issue_type" value={currentIssue.header.issue_type} onChange={e => handleHeaderChange('issue_type', e.target.value as GoodsIssueType)}><option value="SO">SO</option><option value="Transfer">Transfer</option><option value="ReturnToSupplier">Return To Supplier</option><option value="Manual">Manual</option></Select></div>
                 <div className="space-y-2"><Label htmlFor="ref_no">Reference No</Label><Input id="ref_no" value={currentIssue.header.ref_no || ''} onChange={e => handleHeaderChange('ref_no', e.target.value)} /></div>
                 <div className="space-y-2"><Label htmlFor="source_wh_code" required>Source Warehouse</Label><Select id="source_wh_code" value={currentIssue.header.source_wh_code} onChange={e => handleHeaderChange('source_wh_code', e.target.value)}><option value="">Select Source</option>{masterData.warehouses.map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}</Select></div>
                 { currentIssue.header.issue_type === 'Transfer' && <div className="space-y-2"><Label htmlFor="destination_wh_code" required>Destination Warehouse</Label><Select id="destination_wh_code" value={currentIssue.header.destination_wh_code || ''} onChange={e => handleHeaderChange('destination_wh_code', e.target.value)}><option value="">Select Destination</option>{masterData.warehouses.filter(w => w.wh_code !== currentIssue.header.source_wh_code).map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}</Select></div> }
                 { currentIssue.header.issue_type === 'SO' && <div className="space-y-2"><Label htmlFor="partner_code">Partner (Customer)</Label><Select id="partner_code" value={currentIssue.header.partner_code || ''} onChange={e => handleHeaderChange('partner_code', e.target.value)}><option value="">Select Partner</option>{masterData.partners.filter(p => p.partner_type === 'Customer').map(p => <option key={p.partner_code} value={p.partner_code}>{p.partner_name}</option>)}</Select></div> }
                 { currentIssue.header.issue_type === 'ReturnToSupplier' && <div className="space-y-2"><Label htmlFor="partner_code">Partner (Supplier)</Label><Select id="partner_code" value={currentIssue.header.partner_code || ''} onChange={e => handleHeaderChange('partner_code', e.target.value)}><option value="">Select Partner</option>{masterData.partners.filter(p => p.partner_type === 'Supplier').map(p => <option key={p.partner_code} value={p.partner_code}>{p.partner_name}</option>)}</Select></div> }
            </div>
             <div className="space-y-2">
                <Label htmlFor="note">Notes</Label>
                <Textarea 
                    id="note" 
                    placeholder="Optional notes about this goods issue..." 
                    value={currentIssue.header.note || ''} 
                    onChange={e => handleHeaderChange('note', e.target.value)} 
                />
            </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <div className="flex justify-between items-center">
                <CardTitle>Line Items</CardTitle>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => showToast("Import coming soon!", "info")}><Import className="mr-2 h-4 w-4" /> Import</Button>
                    <Button variant="outline" size="sm" onClick={() => showToast("Export coming soon!", "info")}><Download className="mr-2 h-4 w-4" /> Export</Button>
                    <Button size="sm" onClick={addLine} disabled={!currentIssue.header.source_wh_code}><PlusCircle className="mr-2 h-4 w-4"/> Add Line</Button>
                </div>
            </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">Line</TableHead><TableHead>Model (SKU)</TableHead><TableHead>Tracking</TableHead>
                <TableHead>Qty Available</TableHead>
                <TableHead>Qty Planned</TableHead><TableHead className="w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
                {currentIssue.lines.length > 0 ? currentIssue.lines.map((line, index) => {
                     const availableModels = masterData.models.filter(model => {
                        const isSelectedElsewhere = currentIssue.lines.some((otherLine, otherIndex) => 
                            otherIndex !== index && otherLine.model_code === model.model_code
                        );
                        return !isSelectedElsewhere || model.model_code === line.model_code;
                    });
                    
                    const stockInfo = onhandStock.find(s => s.model_code === line.model_code);

                    return (
                        <TableRow key={line.id}>
                            <TableCell className="text-center">{line.line_no}</TableCell>
                            <TableCell>
                                <Select value={line.model_code} onChange={e => handleLineChange(index, 'model_code', e.target.value)}>
                                    <option value="">Select Model</option>
                                    {availableModels.map(m => <option key={m.model_code} value={m.model_code}>{`${m.model_name} (${m.model_code})`}</option>)}
                                </Select>
                            </TableCell>
                            <TableCell><Input value={allModels.find(m => m.model_code === line.model_code)?.tracking_type || 'N/A'} disabled /></TableCell>
                            <TableCell><Input value={stockInfo?.qty_available ?? 'N/A'} disabled className="text-green-600 font-semibold" /></TableCell>
                            <TableCell><Input type="number" value={line.qty_planned} readOnly={currentIssue.header.issue_mode === 'Detail'} onChange={e => handleLineChange(index, 'qty_planned', Number(e.target.value))} min="0" /></TableCell>
                            <TableCell className="flex items-center gap-1">
                                {currentIssue.header.issue_mode === 'Detail' && <Button variant="outline" size="icon" onClick={() => openDetailPopup(index)}><Edit className="h-4 w-4" /></Button>}
                                <Button variant="ghost" size="icon" onClick={() => removeLine(line.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                            </TableCell>
                        </TableRow>
                    );
                }) : <TableRow><TableCell colSpan={6} className="text-center h-24">{!currentIssue.header.source_wh_code ? "Please select a Source Warehouse to add items." : "No items added yet."}</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 bg-gray-100/80 dark:bg-gray-800/80 backdrop-blur-sm py-4 px-6 flex justify-end gap-2 rounded-t-lg -mx-4 -mb-6 md:-mx-8 md:-mb-8">
        <Button variant="primary" onClick={() => validateAndSave('Draft')} disabled={isLoadingMaster}><Save className="mr-2 h-4 w-4"/> Save</Button>
        <Button variant="info" onClick={() => validateAndSave('Created')} disabled={isLoadingMaster}>Create</Button>
      </div>

      {isPopupOpen && editingLineIndex !== null && (
          <GoodsIssueDetailPopup
            isOpen={isPopupOpen}
            onClose={() => setIsPopupOpen(false)}
            line={currentIssue.lines[editingLineIndex]}
            warehouseCode={currentIssue.header.source_wh_code}
            onSave={handleSaveDetails}
          />
      )}
    </div>
  );
};

export default GoodsIssueEditView;