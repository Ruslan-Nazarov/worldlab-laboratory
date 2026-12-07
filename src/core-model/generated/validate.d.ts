interface Check {
  (input: unknown): boolean;
  errors?: Array<{instancePath: string; message?: string; params: { missingProperty?: string } }> | null;
}
export const World: Check, Workspace: Check, LabStates: Check, CityState: Check;
