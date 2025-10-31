import { supabase } from './client';

// Centralized error handler for this module
const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};


// This is for the main Onhand aggregate page
export interface AggregatedOnhandRecord {
  model_code: string;
  model_name: string;
  tracking_type: string;
  wh_code: string;
  wh_name: string;
  qty_onhand: number;
  qty_reserved: number;
  qty_available: number;
}

// This is for the detailed view of a specific item at a specific location
export interface DetailedOnhandRecord {
  loc_code: string;
  loc_name?: string; // Added to display location name
  tracking_code: string; // serial_number or lot_no
  tracking_type: 'Serial' | 'Lot' | 'None';
  qty_onhand: number;
  qty_reserved: number;
  partner_source: string | null;
  date_received: string | null;
  reservation_status: string;
  goods_status: string;
  reservation_ref: string | null;
  expiry_date: string | null; // Changed to string to match DB return, can be parsed later
}

export interface OnhandHistoryRecord {
  posted_at: string;
  ref_no: string;
  trans_type: string;
  qty_change: number;
  user_id: string | null;
  location: string | null;
}

export interface OnhandFilters {
    wh_code?: string | 'All';
    tracking_type?: string | 'All';
}

// FIX: This function now calls a robust backend RPC for aggregation,
// improving performance and centralizing business logic.
export const getAggregatedOnhand = async (filters?: OnhandFilters): Promise<AggregatedOnhandRecord[]> => {
    try {
        const { data, error } = await supabase.rpc('get_aggregated_onhand', {
            p_tracking_type: filters?.tracking_type === 'All' ? null : filters?.tracking_type,
            p_wh_code: filters?.wh_code === 'All' ? null : filters?.wh_code
        });

        if (error) {
            handleSupabaseError(error, 'fetching aggregated onhand stock');
        }
        
        return data || [];

    } catch (error) {
        handleSupabaseError(error, 'fetching and aggregating onhand stock');
        return []; // Return empty on error
    }
};

// Function for the detail page's "Current Status" tab, using the correct DB function name
export const getOnhandDetailsByWarehouse = async (
  modelCode: string,
  warehouseCode: string
): Promise<DetailedOnhandRecord[]> => {
    const { data, error } = await supabase.rpc('get_detailed_onhand_status', {
        p_model_code: modelCode,
        p_wh_code: warehouseCode
    });

    if (error) {
       handleSupabaseError(error, 'fetching detailed onhand status by warehouse');
    }
    return data || [];
};

// Function for the detail page's "History" tab
export const getOnhandHistoryByWarehouse = async (
  modelCode: string,
  warehouseCode: string
): Promise<OnhandHistoryRecord[]> => {
    // This function now calls a dedicated RPC to efficiently and securely fetch
    // aggregated transaction history, respecting RLS policies.
    const { data, error } = await supabase.rpc('get_onhand_history', {
        p_model_code: modelCode,
        p_wh_code: warehouseCode
    });

    if (error) {
       handleSupabaseError(error, 'fetching onhand history via RPC');
    }
    
    // The RPC returns data pre-aggregated by document reference, matching the business logic.
    return data || [];
};