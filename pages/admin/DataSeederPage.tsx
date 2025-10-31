import React, { useState } from 'react';
import { supabase } from '../../lib/supabase/client';
import { Button } from '../../components/ui/button';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '../../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../components/ui/dialog';
import { 
    AlertTriangle, Play, Trash2, Zap, 
    ArrowDownToLine, ArrowUpFromLine, Truck, ClipboardCheck, ArrowLeft 
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type RpcName = 
  | 'clear_master_data' 
  | 'clear_all_transactional_data' 
  | 'seed_master_data'
  | 'seed_basic_onhand'
  | 'seed_gr_draft_additive'
  | 'seed_gr_created_additive'
  | 'seed_gr_receiving_additive'
  | 'seed_gr_received_additive'
  | 'seed_gr_completed_additive'
  | 'seed_gi_draft_additive'
  | 'seed_gi_created_additive'
  | 'seed_gi_picking_additive'
  | 'seed_gi_picked_additive'
  | 'seed_gi_completed_additive'
  | 'seed_gt_created_additive'
  | 'seed_gt_exporting_additive'
  | 'seed_gt_in_transit_additive'
  | 'seed_gt_completed_additive'
  | 'seed_ic_draft_additive'
  | 'seed_ic_created_additive'
  | 'seed_ic_counted_additive'
  | 'seed_ic_completed_with_discrepancy';

interface Scenario {
  title: string;
  description: string;
  rpcName: RpcName;
  prerequisite?: string;
  destructive?: boolean;
}

interface ScenarioGroup {
  title: string;
  icon: React.ElementType;
  scenarios: Scenario[];
}

const scenarioGroups: ScenarioGroup[] = [
    {
        title: "Goods Receipt Scenarios",
        icon: ArrowDownToLine,
        scenarios: [
            { title: "Draft", description: "Creates a new GR in 'Draft' status.", rpcName: "seed_gr_draft_additive" },
            { title: "Created", description: "Creates a new GR in 'Created' status, ready for receiving.", rpcName: "seed_gr_created_additive" },
            { title: "Receiving", description: "Simulates a partially received GR, in 'Receiving' status.", rpcName: "seed_gr_receiving_additive" },
            { title: "Received", description: "Simulates a fully received GR, ready for approval.", rpcName: "seed_gr_received_additive" },
            { title: "Completed", description: "Simulates a full lifecycle GR, updating on-hand stock.", rpcName: "seed_gr_completed_additive" },
        ]
    },
    {
        title: "Goods Issue Scenarios",
        icon: ArrowUpFromLine,
        scenarios: [
            { title: "Draft", description: "Creates a new GI in 'Draft' status.", rpcName: "seed_gi_draft_additive", prerequisite: "Requires on-hand stock." },
            { title: "Created (Reserved)", description: "Creates a GI and reserves stock, moving to 'Created'.", rpcName: "seed_gi_created_additive", prerequisite: "Requires available on-hand stock." },
            { title: "Picking", description: "Creates a GI and moves it to 'Picking' status.", rpcName: "seed_gi_picking_additive", prerequisite: "Requires available on-hand stock." },
            { title: "Picked", description: "Simulates a picked GI, ready for approval.", rpcName: "seed_gi_picked_additive", prerequisite: "Requires available on-hand stock." },
            { title: "Completed", description: "Simulates a full lifecycle GI, deducting on-hand stock.", rpcName: "seed_gi_completed_additive", prerequisite: "Requires available on-hand stock." },
        ]
    },
    {
        title: "Goods Transfer Scenarios",
        icon: Truck,
        scenarios: [
            { title: "Created", description: "Creates a GT and auto-creates the related GI.", rpcName: "seed_gt_created_additive", prerequisite: "Requires on-hand stock." },
            { title: "Exporting", description: "Creates a GT and simulates pick start, moving it to 'Exporting'.", rpcName: "seed_gt_exporting_additive", prerequisite: "Requires on-hand stock." },
            { title: "In-Transit", description: "Simulates GI completion, moving GT to 'In-Transit' and creating a GR.", rpcName: "seed_gt_in_transit_additive", prerequisite: "Requires on-hand stock." },
            { title: "Completed", description: "Simulates a full lifecycle GT, moving stock between warehouses.", rpcName: "seed_gt_completed_additive", prerequisite: "Requires on-hand stock." },
        ]
    },
    {
        title: "Inventory Count Scenarios",
        icon: ClipboardCheck,
        scenarios: [
            { title: "Draft", description: "Creates a new, empty IC header.", rpcName: "seed_ic_draft_additive" },
            { title: "Created (Snapshot)", description: "Creates an IC, syncs on-hand, and creates a snapshot.", rpcName: "seed_ic_created_additive", prerequisite: "Requires on-hand stock." },
            { title: "Counted", description: "Simulates a full count, moving IC to 'Counted' for approval.", rpcName: "seed_ic_counted_additive", prerequisite: "Requires on-hand stock." },
            { title: "Completed (with Discrepancy)", description: "Simulates a full lifecycle IC with a discrepancy. Does NOT post adjustments.", rpcName: "seed_ic_completed_with_discrepancy", prerequisite: "Requires on-hand stock." },
        ]
    }
];

const ScenarioCard: React.FC<{ scenario: Scenario; onRun: (rpc: RpcName) => void; disabled: boolean }> = ({ scenario, onRun, disabled }) => (
    <Card className="flex flex-col">
        <CardHeader className="pb-4">
            <CardTitle>{scenario.title}</CardTitle>
            <CardDescription>{scenario.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex-grow">
            {scenario.prerequisite && <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">{scenario.prerequisite}</p>}
        </CardContent>
        <CardFooter>
            <Button variant="outline" onClick={() => onRun(scenario.rpcName)} disabled={disabled} className="w-full">
                <Play className="mr-2 h-4 w-4" /> Run Scenario
            </Button>
        </CardFooter>
    </Card>
);


const DataSeederPage: React.FC = () => {
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [isSeeding, setIsSeeding] = useState(false);
    const [confirmAction, setConfirmAction] = useState<Scenario | null>(null);

    const handleRunRpc = async (rpcName: RpcName) => {
        setIsSeeding(true);
        try {
            const { data, error } = await supabase.rpc(rpcName);
            if (error) throw error;
            showToast(data || `Action '${rpcName}' executed successfully.`, 'success');
        } catch (err: unknown) {
            const errorMessage = err instanceof Error ? err.message : `Failed to execute action '${rpcName}'.`;
            showToast(errorMessage, 'error');
        } finally {
            setIsSeeding(false);
        }
    };

    const handleRun = (scenario: Scenario) => {
        if (scenario.destructive) {
            setConfirmAction(scenario);
        } else {
            handleRunRpc(scenario.rpcName);
        }
    };

    const executeConfirmedAction = () => {
        if (confirmAction) {
            handleRunRpc(confirmAction.rpcName);
            setConfirmAction(null);
        }
    };

    const setupScenarios: Scenario[] = [
        { title: "Seed Master Data", description: "Populates essential master data (Orgs, Warehouses, Models, etc.) if it's empty.", rpcName: "seed_master_data" },
        { 
            title: "Add On-hand Stock", 
            description: "Adds a large batch of new on-hand inventory (Serials, Lots, etc.) without clearing existing data.", 
            rpcName: "seed_basic_onhand", 
            destructive: false
        },
    ];

    const cleanupScenarios: Scenario[] = [
        { title: "Clear All Transactions", description: "Deletes all GR, GI, GT, IC, and on-hand stock. Master data remains.", rpcName: "clear_all_transactional_data", destructive: true },
        { title: "Clear All Data", description: "Deletes ALL data in the database, including master data.", rpcName: "clear_master_data", destructive: true },
    ];

    return (
        <div className="space-y-8">
             <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => navigate('/dashboard/admin')}>
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                    <h1 className="text-2xl font-bold">Data Seeder: Scenario Library</h1>
                    <p className="text-sm text-gray-500">
                        Run scenarios to add sample data for testing and demos.
                    </p>
                </div>
            </div>

            <Card className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20 text-yellow-800 dark:text-yellow-300">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5"/>Development Use Only</CardTitle>
                    <CardDescription className="text-yellow-700 dark:text-yellow-400/80">Cleanup actions will permanently delete data. Scenario actions are additive and create new, independent records.</CardDescription>
                </CardHeader>
            </Card>

            <div className="space-y-4">
                <h2 className="text-lg font-semibold flex items-center gap-2"><Trash2 className="h-5 w-5 text-red-500"/>Cleanup Actions</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cleanupScenarios.map(s => <Button key={s.rpcName} variant="destructive" onClick={() => handleRun(s)} disabled={isSeeding}>{s.title}</Button>)}
                </div>
            </div>

            <div className="space-y-4">
                <h2 className="text-lg font-semibold flex items-center gap-2"><Zap className="h-5 w-5 text-indigo-500"/>Setup Actions</h2>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {setupScenarios.map(s => <Button key={s.rpcName} variant="system" onClick={() => handleRun(s)} disabled={isSeeding}>{s.title}</Button>)}
                </div>
            </div>

            {scenarioGroups.map(group => (
                <div key={group.title} className="space-y-4">
                    <h2 className="text-lg font-semibold flex items-center gap-2"><group.icon className="h-5 w-5 text-indigo-500" />{group.title}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {group.scenarios.map(scenario => (
                            <ScenarioCard key={scenario.rpcName} scenario={scenario} onRun={() => handleRun(scenario)} disabled={isSeeding} />
                        ))}
                    </div>
                </div>
            ))}
            
            <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2"><AlertTriangle className="text-red-500"/>Confirm Destructive Action</DialogTitle>
                        <DialogDescription className="pt-2">You are about to run: <strong>{confirmAction?.title}</strong>. {confirmAction?.description} This cannot be undone.</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
                        <Button variant="destructive" onClick={executeConfirmedAction}>Yes, Proceed</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </div>
    );
};

export default DataSeederPage;