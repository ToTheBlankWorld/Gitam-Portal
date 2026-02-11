/**
 * Utility function to check if server is enabled
 */
export async function isServerEnabled(): Promise<boolean> {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) return true; // Default to true if check fails
    
    const data = await response.json();
    return data.enabled !== false; // Default to true if not explicitly false
  } catch (error) {
    console.error("Error checking server status:", error);
    return true; // Default to true if request fails
  }
}
