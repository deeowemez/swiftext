// Test account details come from the environment, never from the repository.
export const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Set ${name} to run the frontend tests`);
  }
  return value;
};
