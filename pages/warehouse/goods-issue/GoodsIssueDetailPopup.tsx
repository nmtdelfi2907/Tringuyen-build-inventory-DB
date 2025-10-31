import React, { useState, useEffect, useCallback } from 'react';
// FIX: Removed obsolete comment.
import { GoodsIssueLineWithDetails, GoodsIssueDetail, getAvailableStockForGI, AvailableStock } from '../../../lib/supabase/goodsIssue';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { useToast } from '../../../contexts/ToastContext';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui/table';
import { PlusCircle, Search, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '../../../components/ui/card';
import { Skeleton } from '../../../components/ui/skeleton';

interface PopupProps {
  isOpen: boolean;
  onClose: () => void;
  line: GoodsIssueLineWithDetails;
  warehouseCode: string;
  onSave: (details: GoodsIssueDetail[]) => void;
}

const ITEMS_PER_PAGE = 5;

const GoodsIssueDetailPopup: React.FC<PopupProps> = ({ isOpen, onClose, line, warehouseCode, onSave }) => {
    const { showToast } = useToast();
    const [availableStock, setAvailableStock] = useState<AvailableStock[]>([]);
    const [selectedDetails, setSelectedDetails] = useState<GoodsIssueDetail[]>(line.details || []);
    const [isLoading, setIsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [lotQuantities, setLotQuantities] = useState<Record<string, number>>({});
    const [currentPage, setCurrentPage] = useState(1);
    
    const trackingType = line.mdm_model_goods?.tracking_type;

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 300); // 300ms debounce
        return () => clearTimeout(handler);
    }, [searchTerm]);

    const fetchStock = useCallback(async () => {
        if (!warehouseCode || !line.model_code) return;
        setIsLoading(true);
        try {
            const stock = await getAvailableStockForGI(warehouseCode, line.model_code, debouncedSearchTerm);
            setAvailableStock(stock);
            setCurrentPage(1); // Reset to first page on new data
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Failed to fetch available stock', 'error');
        } finally {
            setIsLoading(false);
        }
    }, [warehouseCode, line.model_code, debouncedSearchTerm, showToast]);

    useEffect(() => {
        if (isOpen) {
            fetchStock();
            setSelectedDetails(line.details || []);
        }
    }, [isOpen, fetchStock, line.details]);
    
    const handleAddDetail = (stockItem: AvailableStock) => {
        if (trackingType === 'Serial') {
            if (selectedDetails.some(d => d.serial_number === stockItem.value)) {
                showToast(`Serial number ${stockItem.value} is already selected.`, 'info');
                return;
            }
            const newDetail: GoodsIssueDetail = { id: `new-${Date.now()}`, line_id: line.id, serial_number: stockItem.value, qty_planned: 1, created_at: '' };
            setSelectedDetails(prev => [...prev, newDetail]);
        }
        if (trackingType === 'Lot') {
            const qtyToAdd = lotQuantities[stockItem.value] || 0;
            if (qtyToAdd <= 0) { showToast('Please enter a quantity greater than 0.', 'error'); return; }

            const totalSelectedForLot = selectedDetails.filter(d => d.lot_code === stockItem.value).reduce((sum, d) => sum + d.qty_planned, 0);
            if (qtyToAdd + totalSelectedForLot > stockItem.qty) { 
                showToast(`Quantity cannot exceed available stock for Lot ${stockItem.value}. Available: ${stockItem.qty}, Already Selected: ${totalSelectedForLot}`, 'error'); 
                return; 
            }
            
            const newDetail: GoodsIssueDetail = { id: `new-${Date.now()}`, line_id: line.id, lot_code: stockItem.value, qty_planned: qtyToAdd, created_at: '' };
            setSelectedDetails(prev => [...prev, newDetail]);
            setLotQuantities(prev => ({...prev, [stockItem.value]: 0}));
        }
        if (trackingType === 'None') {
            const qtyToAdd = lotQuantities['none'] || 0;
            if (qtyToAdd <= 0) { showToast('Please enter a quantity greater than 0.', 'error'); return; }
            const totalSelected = selectedDetails.reduce((sum, d) => sum + d.qty_planned, 0);
            if (qtyToAdd + totalSelected > stockItem.qty) {
                 showToast(`Quantity cannot exceed available stock. Available: ${stockItem.qty}, Already Selected: ${totalSelected}`, 'error'); 
                 return;
            }
             const newDetail: GoodsIssueDetail = { id: `new-${Date.now()}`, line_id: line.id, qty_planned: qtyToAdd, created_at: '' };
            setSelectedDetails(prev => [...prev, newDetail]);
            setLotQuantities(prev => ({...prev, ['none']: 0}));
        }
    };

    const handleRemoveDetail = (detailId: string) => {
        setSelectedDetails(prev => prev.filter(d => d.id !== detailId));
    };

    const handleSave = () => onSave(selectedDetails);

    // Pagination logic
    const totalPages = Math.ceil(availableStock.length / ITEMS_PER_PAGE);
    const paginatedStock = availableStock.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="w-[90vw] max-w-[1600px] h-[85vh] flex flex-col">
                <DialogHeader><DialogTitle>Add Details for: {line.mdm_model_goods?.model_name}</DialogTitle></DialogHeader>
                
                <div className="flex flex-row gap-4 flex-grow overflow-hidden">
                    {/* Available Stock */}
                    <Card className="flex flex-col w-1/2 h-full overflow-hidden">
                        <CardHeader>
                            <h3 className="font-semibold">Available Stock ({trackingType})</h3>
                            { trackingType !== 'None' && 
                                <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" /><Input placeholder="Search Serial/Lot..." className="pl-8" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></div>
                            }
                        </CardHeader>
                        <CardContent className="flex-grow overflow-y-auto p-0">
                            {isLoading ? <div className="p-6"><Skeleton className="h-20 w-full" /></div> : availableStock.length === 0 ? <p className="text-center text-sm text-gray-500 py-4">No available stock found.</p> :
                            <Table><TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Available Qty</TableHead><TableHead className="w-40">Action</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {paginatedStock.map(item => (
                                        <TableRow key={item.value}>
                                            <TableCell>{item.label}</TableCell>
                                            <TableCell>{item.qty - (selectedDetails.filter(d => d.serial_number === item.value || d.lot_code === item.value).reduce((sum,d) => sum + d.qty_planned, 0))}</TableCell>
                                            <TableCell className="flex items-center">
                                                {(trackingType === 'Lot' || trackingType === 'None') && <Input type="number" min="1" max={item.qty} value={lotQuantities[trackingType === 'None' ? 'none' : item.value] || ''} onChange={e => setLotQuantities(prev => ({...prev, [trackingType === 'None' ? 'none' : item.value]: parseInt(e.target.value)}))} className="w-20 mr-2 h-8"/>}
                                                <Button size="icon" className="h-8 w-8" onClick={() => handleAddDetail(item)} disabled={trackingType === 'Serial' && selectedDetails.some(d => d.serial_number === item.value)}><PlusCircle className="h-4 w-4"/></Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            }
                        </CardContent>
                         {totalPages > 1 && (
                            <div className="flex items-center justify-end space-x-2 p-4 border-t">
                                <span className="text-sm text-gray-500">Page {currentPage} of {totalPages}</span>
                                <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}>Previous</Button>
                                <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}>Next</Button>
                            </div>
                        )}
                    </Card>
                
                    {/* Selected Items */}
                    <Card className="flex flex-col w-1/2 h-full overflow-hidden">
                        <CardHeader><h3 className="font-semibold">Selected Items ({selectedDetails.reduce((sum, d) => sum + d.qty_planned, 0)})</h3></CardHeader>
                        <CardContent className="flex-grow overflow-y-auto">
                            {selectedDetails.length === 0 ? <p className="text-center text-sm text-gray-500 py-4">No items selected yet.</p> :
                            <Table><TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Qty</TableHead><TableHead className="w-12">Action</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {selectedDetails.map(detail => (
                                        <TableRow key={detail.id}>
                                            <TableCell>{detail.serial_number || detail.lot_code || 'N/A'}</TableCell>
                                            <TableCell>{detail.qty_planned}</TableCell>
                                            <TableCell><Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleRemoveDetail(detail.id)}><Trash2 className="h-4 w-4 text-red-500"/></Button></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            }
                        </CardContent>
                    </Card>

                </div>

                <DialogFooter>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Save Details</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default GoodsIssueDetailPopup;