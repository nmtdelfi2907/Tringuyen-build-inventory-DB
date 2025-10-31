import { supabase } from './client';

export type OrganizationStatus = 'Active' | 'Inactive';

export interface Organization {
  org_code: string;
  org_name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  status: OrganizationStatus;
  created_by: string;
  created_at: string;
}

export type OrganizationInsert = Omit<Organization, 'created_at'>;
export type OrganizationUpdate = Omit<Organization, 'org_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getOrganizations = async (): Promise<Organization[]> => {
  const { data, error } = await supabase
    .from('mdm_organization')
    .select('*')
    .order('org_code', { ascending: true });

  if (error) handleSupabaseError(error, 'fetching organizations');
  return data || [];
};

export const addOrganization = async (org: OrganizationInsert): Promise<Organization> => {
    const { data, error } = await supabase
        .from('mdm_organization')
        .upsert(org)
        .select()
        .single();
    
    if (error) {
        handleSupabaseError(error, 'upserting organization');
    }
    if (!data) throw new Error("Failed to upsert organization.");
    return data;
};

export const updateOrganization = async (org_code: string, org: OrganizationUpdate): Promise<Organization> => {
    const { data, error } = await supabase
        .from('mdm_organization')
        .update(org)
        .eq('org_code', org_code)
        .select()
        .single();

    if (error) handleSupabaseError(error, 'updating organization');
    if (!data) throw new Error("Organization not found or you may not have permission to modify it.");
    
    return data;
};