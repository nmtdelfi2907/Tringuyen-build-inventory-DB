import { supabase } from './client';
import { Organization } from './organization';

export type BranchStatus = 'Active' | 'Inactive';

export interface Branch {
  branch_code: string;
  branch_name: string;
  org_code: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  status: BranchStatus;
  created_by: string;
  created_at: string;
}

export interface BranchWithOrg extends Branch {
    mdm_organization: Pick<Organization, 'org_name'> | null;
}


export type BranchInsert = Omit<Branch, 'created_at'>;
export type BranchUpdate = Omit<Branch, 'branch_code' | 'created_by' | 'created_at'>;

const handleSupabaseError = (error: any, context: string) => {
    console.error(`Supabase error in ${context}:`, JSON.stringify(error, null, 2));
    const userFriendlyMessage = `Supabase error in ${context}: ${error.message || 'An unexpected error occurred.'} ${error.details || ''}`.trim();
    throw new Error(userFriendlyMessage);
};

export const getBranches = async (): Promise<BranchWithOrg[]> => {
  const { data, error } = await supabase
    .from('mdm_branch')
    .select(`
      *,
      mdm_organization (
        org_name
      )
    `)
    .order('branch_code', { ascending: true });

  if (error) handleSupabaseError(error, 'fetching branches');
  return data || [];
};

export const addBranch = async (branch: BranchInsert): Promise<Branch> => {
    const { data, error } = await supabase
        .from('mdm_branch')
        .upsert(branch)
        .select()
        .single();
    
    if (error) {
       handleSupabaseError(error, 'upserting branch');
    }
    if (!data) throw new Error("Failed to upsert the branch.");
    return data;
};

export const updateBranch = async (branch_code: string, branch: BranchUpdate): Promise<Branch> => {
    const { data, error } = await supabase
        .from('mdm_branch')
        .update(branch)
        .eq('branch_code', branch_code)
        .select()
        .single();

    if (error) handleSupabaseError(error, 'updating branch');
    if (!data) throw new Error("Branch not found or you may not have permission to modify it.");
    
    return data;
};