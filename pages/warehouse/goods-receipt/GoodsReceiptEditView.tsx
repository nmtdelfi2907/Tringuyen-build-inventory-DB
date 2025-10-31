import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    FullGoodsReceipt, 
    GoodsReceiptHeader, 
    GoodsReceiptLine,
    GoodsReceiptLineWithDetails 
} from '../../../lib/supabase/goodsReceipt';
import { Warehouse, getWarehouses } from '../../../lib/supabase/warehouse';
import { Partner, getPartners } from '../../../lib/supabase/partner';
import { ModelGoodsWithDetails, getModelGoods } from '../../../lib/supabase/modelGoods';
import { useToast } from '../../../contexts/ToastContext';
import { Button } from '../../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '../../../components/ui/table';
import { Input } from '../../../components/ui/input';
import { Select } from '../../../components/ui/select';
import { Label } from '../../../components/ui/label';
import { ArrowLeft, PlusCircle, Save, Trash2, Import, Download } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';
import { Textarea } from '../../../components/ui/textarea';

interface EditViewProps {
  receipt: FullGoodsReceipt;
  onSave: (header: GoodsReceiptHeader, lines: GoodsReceiptLine[], newStatus: 'Draft' | 'Created') => void;
}

const GoodsReceiptEditView: React.FC<EditViewProps> = ({ receipt, onSave }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [header, setHeader] = useState(receipt.header);
  const [lines, setLines] = useState<GoodsReceiptLineWithDetails[]>(receipt.lines);
  
  const [masterData, setMasterData] = useState({
    warehouses: [] as Warehouse[],
    partners: [] as Partner[],
    models: [] as ModelGoodsWithDetails[]
  });
  const [isLoadingMaster, setIsLoadingMaster] = useState(true);

  const fetchMasterData = useCallback(async () => {
    try {
        const [warehouses, partners, models] = await Promise.all([
            getWarehouses(),
            getPartners(),
            getModelGoods(),
        ]);
        setMasterData({
            warehouses: warehouses.filter(w => w.status === 'Active'),
            partners: partners.filter(p => p.status === 'Active'),
            models: models.filter(m => m.status === 'Active'),
        });
    } catch (err) {
        showToast('Failed to load master data. Some fields may not work correctly.', 'error');
    } finally {
        setIsLoadingMaster(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchMasterData();
  }, [fetchMasterData]);

  const handleHeaderChange = (field: keyof GoodsReceiptHeader, value: any) => {
    setHeader(prev => ({ ...prev, [field]: value }));
  };

  const handleLineChange = (index: number, field: keyof GoodsReceiptLine, value: any) => {
    const newLines = [...lines];
    const line = newLines[index] as any;
    line[field] = value;
    
    // Auto-populate UOM when model is selected
    if (field === 'model_code') {
        const selectedModel = masterData.models.find(m => m.model_code === value);
        if(selectedModel) line.uom_code = selectedModel.uom_code;
    }
    setLines(newLines);
  };
  
  const addLine = () => {
    const newLine: GoodsReceiptLineWithDetails = {
        id: `new-${Date.now()}`,
        header_id: header.id,
        line_no: lines.length > 0 ? Math.max(...lines.map(l => l.line_no)) + 1 : 1,
        model_code: '',
        uom_code: '',
        qty_planned: 1,
        qty_received: 0,
        location_code: null,
        created_at: new Date().toISOString(),
        mdm_model_goods: null,
        trx_goods_receipt_transactional_details: [],
    };
    setLines([...lines, newLine]);
  };
  
  const removeLine = (id: string) => {
    setLines(lines.filter(l => l.id !== id));
  };

  const validateAndSave = (status: 'Draft' | 'Created') => {
    if (!header.wh_code) {
        showToast('Destination Warehouse is required.', 'error'); return;
    }
    if (header.receipt_type === 'Transfer' && !header.source_wh_code) {
        showToast('Source Warehouse is required for Transfers.', 'error'); return;
    }
    if ((header.receipt_type === 'PO' || header.receipt_type === 'Return') && !header.partner_code) {
        showToast('Partner is required for this receipt type.', 'error'); return;
    }
    if (status === 'Created' && lines.length === 0) {
        showToast('At least one line item is required to create a receipt.', 'error'); return;
    }
    for(const line of lines) {
        if (!line.model_code || !line.uom_code || line.qty_planned <= 0) {
            showToast(`Line ${line.line_no} is incomplete. Check Model, UoM, and Planned Qty (>0).`, 'error'); return;
        }
    }
    onSave(header, lines, status);
  }

  return (
    <div className="space-y-6">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
                <h1 className="text-2xl font-bold">
                    {header.id ? 'Edit Goods Receipt' : 'Create Goods Receipt'}
                    <Badge variant="outline" className="ml-3 align-middle">{header.status}</Badge>
                </h1>
                <p className="text-sm text-gray-500">Fill in the details to create a new receipt.</p>
            </div>
        </div>
      
      <Card>
        <CardHeader><CardTitle>Header Information</CardTitle></CardHeader>
        <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                 <div className="space-y-2">
                    <Label htmlFor="receipt_type" required>Receipt Type</Label>
                    <Select id="receipt_type" value={header.receipt_type} onChange={e => handleHeaderChange('receipt_type', e.target.value)}>
                        <option value="Manual">Manual</option>
                        <option value="PO">PO</option>
                        <option value="Transfer">Transfer</option>
                        <option value="Return">Return</option>
                    </Select>
                 </div>
                 <div className="space-y-2">
                    <Label htmlFor="ref_no">Reference No</Label>
                    <Input id="ref_no" value={header.ref_no || ''} onChange={e => handleHeaderChange('ref_no', e.target.value)} />
                 </div>
                 { (header.receipt_type === 'PO' || header.receipt_type === 'Return') &&
                    <div className="space-y-2">
                        <Label htmlFor="partner_code" required>Partner</Label>
                        <Select id="partner_code" value={header.partner_code || ''} onChange={e => handleHeaderChange('partner_code', e.target.value)}>
                            <option value="">Select Partner</option>
                            {masterData.partners.map(p => <option key={p.partner_code} value={p.partner_code}>{p.partner_name}</option>)}
                        </Select>
                    </div>
                 }
                 { header.receipt_type === 'Transfer' &&
                    <div className="space-y-2">
                        <Label htmlFor="source_wh_code" required>Source Warehouse</Label>
                        <Select id="source_wh_code" value={header.source_wh_code || ''} onChange={e => handleHeaderChange('source_wh_code', e.target.value)}>
                            <option value="">Select Source</option>
                            {masterData.warehouses.filter(w => w.wh_code !== header.wh_code).map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}
                        </Select>
                    </div>
                 }
                 <div className="space-y-2">
                    <Label htmlFor="wh_code" required>Destination Warehouse</Label>
                    <Select id="wh_code" value={header.wh_code} onChange={e => handleHeaderChange('wh_code', e.target.value)}>
                        <option value="">Select Destination</option>
                        {masterData.warehouses.filter(w => w.wh_code !== header.source_wh_code).map(w => <option key={w.wh_code} value={w.wh_code}>{w.wh_name}</option>)}
                    </Select>
                 </div>
            </div>
             <div className="space-y-2">
                <Label htmlFor="note">Notes</Label>
                <Textarea 
                    id="note" 
                    placeholder="Optional notes about this goods receipt..." 
                    value={header.note || ''} 
                    onChange={e => handleHeaderChange('note', e.target.value)} 
                />
            </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <div className="flex justify-between items-center">
                <div>
                    <CardTitle>Line Items</CardTitle>
                    <p className="text-sm text-gray-500">Details of the goods being received.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" /> Export</Button>
                    <Button variant="outline" size="sm"><Import className="mr-2 h-4 w-4" /> Import</Button>
                    <Button size="sm" onClick={addLine}><PlusCircle className="mr-2 h-4 w-4"/> Add Line</Button>
                </div>
            </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">Line</TableHead>
                <TableHead>Model (SKU)</TableHead>
                <TableHead>Tracking</TableHead>
                <TableHead>UoM</TableHead>
                <TableHead>Qty Planned</TableHead>
                <TableHead className="w-12">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
                {lines.length > 0 ? lines.map((line, index) => {
                    // Filter models to exclude already selected ones, but always include the current line's model
                    const availableModels = masterData.models.filter(model => {
                        const isSelectedElsewhere = lines.some((otherLine, otherIndex) => 
                            otherIndex !== index && otherLine.model_code === model.model_code
                        );
                        return !isSelectedElsewhere || model.model_code === line.model_code;
                    });

                    return (
                        <TableRow key={line.id}>
                            <TableCell className="text-center">{line.line_no}</TableCell>
                            <TableCell>
                                <Select value={line.model_code} onChange={e => handleLineChange(index, 'model_code', e.target.value)}>
                                    <option value="">Select Model</option>
                                    {availableModels.map(m => <option key={m.model_code} value={m.model_code}>{m.model_name} ({m.model_code})</option>)}
                                </Select>
                            </TableCell>
                            <TableCell>
                                <Input value={masterData.models.find(m => m.model_code === line.model_code)?.tracking_type || 'N/A'} disabled />
                            </TableCell>
                            <TableCell>
                                <Input value={line.uom_code} onChange={e => handleLineChange(index, 'uom_code', e.target.value)} disabled />
                            </TableCell>
                            <TableCell>
                                <Input type="number" value={line.qty_planned} onChange={e => handleLineChange(index, 'qty_planned', Number(e.target.value))} min="1" />
                            </TableCell>
                            <TableCell>
                                <Button variant="ghost" size="icon" onClick={() => removeLine(line.id)}><Trash2 className="h-4 w-4 text-red-500" /></Button>
                            </TableCell>
                        </TableRow>
                    );
                }) : (
                    <TableRow><TableCell colSpan={6} className="text-center h-24">No items added yet. Click 'Add Line' to begin.</TableCell></TableRow>
                )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 bg-gray-100/80 dark:bg-gray-800/80 backdrop-blur-sm py-4 px-6 flex justify-end gap-2 rounded-t-lg -mx-4 -mb-6 md:-mx-8 md:-mb-8">
        <Button variant="primary" onClick={() => validateAndSave('Draft')} disabled={isLoadingMaster}>
            <Save className="mr-2 h-4 w-4"/> Save
        </Button>
        <Button variant="info" onClick={() => validateAndSave('Created')} disabled={isLoadingMaster}>
            Create
        </Button>
      </div>
    </div>
  );
};

export default GoodsReceiptEditView;