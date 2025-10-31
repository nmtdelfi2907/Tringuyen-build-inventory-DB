import { supabase } from './client';
import { WarehouseWithDetails } from './warehouse';

export type LocationStatus = 'Active' | 'Inactive';

export interface Location {
  wh_code: string;
  loc_code: string;
  loc_name: string;
  status: LocationStatus;
  allowed_goods_types: string[] | null;
  forbidden_goods_types: string[] | null;
  created_by: string;
  created_at: string;
}

// This type is for fetching data, including parent names.
export interface LocationWithDetails extends Location {
    mdm_warehouse: WarehouseWithDetails | null;
}


export type LocationInsert = Omit<Location, 'created_at'>;
export type LocationUpdate = Omit<Location, 'wh_code' | 'loc_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getLocations = async (): Promise<LocationWithDetails[]> => {
  const { data, error } = await supabase
    .from('mdm_location')
    .select(`
      *,
      mdm_warehouse (
        *,
        mdm_branch (
            *,
            mdm_organization (*)
        )
      )
    `)
    .order('loc_code', { ascending: true });

  if (error) {
    handleSupabaseError(error, 'fetching locations');
  }

  return (data as LocationWithDetails[]) || [];
};

export const getLocationsByWarehouse = async (warehouseCode: string): Promise<Pick<Location, 'loc_code' | 'loc_name'>[]> => {
    const { data, error } = await supabase.rpc('get_locations_by_warehouse', { p_wh_code: warehouseCode });
    if (error) {
        handleSupabaseError(error, 'fetching locations by warehouse');
    }
    return data || [];
}

export const getLocationsWithStock = async (warehouseCode: string): Promise<{loc_code: string, loc_name: string}[]> => {
    const { data, error } = await supabase.rpc('get_locations_with_stock', { p_wh_code: warehouseCode });
    if (error) {
        handleSupabaseError(error, 'fetching locations with stock');
    }
    return data || [];
}

export const getLocationsForModel = async (warehouseCode: string, modelCode: string): Promise<{loc_code: string, loc_name: string}[]> => {
    if (!warehouseCode || !modelCode) return [];
    const { data, error } = await supabase.rpc('get_locations_for_model_in_warehouse', { 
        p_wh_code: warehouseCode,
        p_model_code: modelCode
    });
    if (error) {
        handleSupabaseError(error, 'fetching locations for model');
    }
    return data || [];
}


export const addLocation = async (location: LocationInsert): Promise<Location> => {
    const { data, error } = await supabase
        .from('mdm_location')
        .upsert(location)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting location');
    }
    if (!data) {
        throw new Error("Failed to upsert the location.");
    }

    return data;
};

export const updateLocation = async (wh_code: string, loc_code: string, location: LocationUpdate): Promise<Location> => {
    const { data, error } = await supabase
        .from('mdm_location')
        .update(location)
        .eq('wh_code', wh_code)
        .eq('loc_code', loc_code)
        .select()
        .single();

    if (error) {
        handleSupabaseError(error, 'updating location');
    }
    if (!data) {
        throw new Error("Location not found or you may not have permission to modify it.");
    }
    
    return data;
};