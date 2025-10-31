import { supabase } from './client';
import { Branch } from './branch';
import { Organization } from './organization';

export type WarehouseStatus = 'Active' | 'Inactive';
export type WarehouseType = 'Central' | 'Sub' | 'Virtual' | 'Other';

export interface Warehouse {
  wh_code: string;
  wh_name: string;
  branch_code: string;
  address?: string | null;
  storage_capacity?: number | null;
  warehouse_type?: WarehouseType | null;
  status: WarehouseStatus;
  created_by: string;
  created_at: string;
}

// This type is for fetching data, including parent names.
export interface WarehouseWithDetails extends Warehouse {
    mdm_branch: (Pick<Branch, 'branch_name'> & {
        mdm_organization: Pick<Organization, 'org_name'> | null;
    }) | null;
}


export type WarehouseInsert = Omit<Warehouse, 'created_at'>;
export type WarehouseUpdate = Omit<Warehouse, 'wh_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getWarehouses = async (): Promise<WarehouseWithDetails[]> => {
  const { data, error } = await supabase
    .from('mdm_warehouse')
    .select(`
      *,
      mdm_branch (
        branch_name,
        mdm_organization (
          org_name
        )
      )
    `)
    .order('wh_code', { ascending: true });

  if (error) {
    handleSupabaseError(error, 'fetching warehouses');
  }

  return (data as WarehouseWithDetails[]) || [];
};

export const addWarehouse = async (warehouse: WarehouseInsert): Promise<Warehouse> => {
    const { data, error } = await supabase
        .from('mdm_warehouse')
        .upsert(warehouse)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting warehouse');
    }
    if (!data) {
        throw new Error("Failed to upsert the warehouse.");
    }

    return data;
};

export const updateWarehouse = async (wh_code: string, warehouse: WarehouseUpdate): Promise<Warehouse> => {
    const { data, error } = await supabase
        .from('mdm_warehouse')
        .update(warehouse)
        .eq('wh_code', wh_code)
        .select()
        .single();

    if (error) {
        handleSupabaseError(error, 'updating warehouse');
    }
    if (!data) {
        throw new Error("Warehouse not found or you may not have permission to modify it.");
    }
    
    return data;
};