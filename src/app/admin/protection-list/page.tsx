"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trash2, Plus, Search, AlertCircle, X, Edit2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface ProtectionEntry {
  id: string;
  registration_number: string;
  protection_message: string;
  owner_email: string | null;
  created_at: string;
}

export default function ProtectionListPage() {
  const [entries, setEntries] = useState<ProtectionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addFormData, setAddFormData] = useState({
    regdno: "",
    message: "",
    ownerEmail: "",
  });
  const [editFormData, setEditFormData] = useState({
    regdno: "",
    message: "",
    ownerEmail: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Fetch protection list
  useEffect(() => {
    const fetchProtectionList = async () => {
      try {
        setLoading(true);
        const userEmail = localStorage.getItem("userEmail") || "";
        const response = await fetch("/api/admin/protection-list", {
          credentials: "include",
          headers: {
            "x-user-email": userEmail,
          },
        });
        
        if (response.status === 401) {
          toast({
            title: "Not Authenticated",
            description: "Please log in again",
            variant: "destructive",
          });
          return;
        }

        if (response.status === 403) {
          toast({
            title: "Access Denied",
            description: "Only owners can manage the protection list",
            variant: "destructive",
          });
          return;
        }

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to fetch protection list");
        }

        const data = await response.json();
        setEntries(data.data || []);
      } catch (error) {
        console.error("[ProtectionList] Fetch error:", error);
        toast({
          title: "Error",
          description: error instanceof Error ? error.message : "Failed to fetch protection list",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchProtectionList();
  }, [toast]);

  // Add new protection
  const handleAddProtection = async () => {
    if (!addFormData.regdno.trim() || !addFormData.message.trim()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const userEmail = localStorage.getItem("userEmail") || "";

      const response = await fetch("/api/admin/protection-list", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        credentials: "include",
        body: JSON.stringify({
          registration_number: addFormData.regdno,
          protection_message: addFormData.message,
          owner_email: addFormData.ownerEmail || null,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to add protection");
      }

      const result = await response.json();
      setEntries([result.data, ...entries]);
      toast({
        title: "Success",
        description: `Registration ${addFormData.regdno} added to protection list`,
      });

      setAddFormData({ regdno: "", message: "", ownerEmail: "" });
      setShowAddForm(false);
    } catch (error: any) {
      console.error("[ProtectionList] Add error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to add protection",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update existing protection (inline edit)
  const handleUpdateProtection = async (id: string) => {
    if (!editFormData.regdno.trim() || !editFormData.message.trim()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const userEmail = localStorage.getItem("userEmail") || "";

      const response = await fetch(`/api/admin/protection-list/${id}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "x-user-email": userEmail,
        },
        credentials: "include",
        body: JSON.stringify({
          protection_message: editFormData.message,
          registration_number: editFormData.regdno,
          owner_email: editFormData.ownerEmail || null,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update protection");
      }

      setEntries(
        entries.map((e) =>
          e.id === id
            ? {
                ...e,
                protection_message: editFormData.message,
                registration_number: editFormData.regdno,
                owner_email: editFormData.ownerEmail || null,
              }
            : e
        )
      );
      toast({
        title: "Success",
        description: `Protection updated successfully`,
      });

      setEditingId(null);
      setEditFormData({ regdno: "", message: "", ownerEmail: "" });
    } catch (error: any) {
      console.error("[ProtectionList] Update error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update protection",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Remove from protection list
  const handleRemoveProtection = async (id: string, regdno: string) => {
    if (!id || id.trim() === "") {
      toast({
        title: "Error",
        description: "Invalid protection ID",
        variant: "destructive",
      });
      console.error("[ProtectionList] Invalid ID:", id);
      return;
    }

    try {
      const deleteUrl = `/api/admin/protection-list/${id}`;
      console.log(`[ProtectionList] Deleting entry for ${regdno}, URL: ${deleteUrl}`);
      const userEmail = localStorage.getItem("userEmail") || "";

      const response = await fetch(deleteUrl, {
        method: "DELETE",
        credentials: "include",
        headers: {
          "x-user-email": userEmail,
        },
      });

      console.log(`[ProtectionList] Delete response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[ProtectionList] Delete error response:`, errorText);
        let errorMessage = "Failed to remove protection";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorMessage;
        } catch (e) {
          // Could not parse error, use generic message
        }
        throw new Error(errorMessage);
      }

      setEntries(entries.filter((e) => e.id !== id));
      toast({
        title: "Success",
        description: `Registration ${regdno} removed from protection list`,
      });
    } catch (error: any) {
      console.error("[ProtectionList] Delete error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to remove from protection list",
        variant: "destructive",
      });
    }
  };

  // Start editing (inline)
  const handleEditProtection = (entry: ProtectionEntry) => {
    setEditingId(entry.id);
    setEditFormData({
      regdno: entry.registration_number,
      message: entry.protection_message,
      ownerEmail: entry.owner_email || "",
    });
  };

  // Cancel edit
  const handleCancelEdit = () => {
    setEditingId(null);
    setEditFormData({ regdno: "", message: "", ownerEmail: "" });
  };

  // Cancel add
  const handleCancelAdd = () => {
    setShowAddForm(false);
    setAddFormData({ regdno: "", message: "", ownerEmail: "" });
  };

  const filteredEntries = entries.filter((entry) =>
    entry.registration_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Protection List</h1>
          <p className="text-muted-foreground mt-1">
            Manage protected student registrations
          </p>
        </div>
        {!showAddForm && (
          <Button
            onClick={() => setShowAddForm(true)}
            className="bg-purple-600 hover:bg-purple-700"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Protection
          </Button>
        )}
      </div>

      {/* Add Protection Form (only for adding new) */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-card/60 border border-purple-500/30 rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-foreground">Add Protection</h2>
              <button
                onClick={handleCancelAdd}
                className="p-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-200 block mb-2">
                Registration Number
              </label>
              <Input
                placeholder="e.g., 2023001127"
                value={addFormData.regdno}
                onChange={(e) =>
                  setAddFormData({ ...addFormData, regdno: e.target.value })
                }
                className="bg-foreground/[0.05] border-border/60 focus:border-primary"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-200 block mb-2">
                Protection Message
              </label>
              <textarea
                placeholder="Message to show when others try to search this registration"
                value={addFormData.message}
                onChange={(e) =>
                  setAddFormData({ ...addFormData, message: e.target.value })
                }
                className="w-full bg-foreground/[0.05] border border-border/60 rounded-xl px-3 py-2 text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors min-h-24"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-gray-200 block mb-2">
                Owner Email (GITAM Email)
              </label>
              <Input
                placeholder="e.g., 2023001154@gitam.in"
                value={addFormData.ownerEmail}
                onChange={(e) =>
                  setAddFormData({ ...addFormData, ownerEmail: e.target.value })
                }
                className="bg-foreground/[0.05] border-border/60 focus:border-primary"
              />
              <p className="text-xs text-muted-foreground/70 mt-1">
                This user can see their own data. Leave empty if not needed.
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                onClick={handleAddProtection}
                disabled={isSubmitting}
                className="flex-1 bg-purple-600 hover:bg-purple-700"
              >
                {isSubmitting ? "Adding..." : "Add Protection"}
              </Button>
              <Button onClick={handleCancelAdd} variant="outline" className="flex-1">
                Cancel
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground/70" />
        <Input
          placeholder="Search by registration number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="bg-foreground/[0.05] border-border/60 focus:border-primary pl-10"
        />
      </div>

      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-purple-600/30 border-t-purple-600 rounded-full animate-spin" />
        </div>
      )}

      {/* Empty State */}
      {!loading && filteredEntries.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-12"
        >
          <AlertCircle className="w-12 h-12 text-muted-foreground/60 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground/80">No Protected Registrations</h3>
          <p className="text-muted-foreground/70 mt-1">
            {searchQuery ? "No results match your search" : "Add registrations to protect them"}
          </p>
        </motion.div>
      )}

      {/* Protection List */}
      {!loading && filteredEntries.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-3"
        >
          {filteredEntries.map((entry) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card/60 border border-border/60 rounded-lg p-4 hover:border-border transition-colors"
            >
              {editingId === entry.id ? (
                // Inline Edit Form
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-purple-400">Editing Protection</h3>
                    <button
                      onClick={handleCancelEdit}
                      className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-200 block mb-2">
                      Registration Number
                    </label>
                    <Input
                      value={editFormData.regdno}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, regdno: e.target.value })
                      }
                      className="bg-foreground/[0.05] border-border/60 focus:border-primary"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-200 block mb-2">
                      Protection Message
                    </label>
                    <textarea
                      value={editFormData.message}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, message: e.target.value })
                      }
                      className="w-full bg-foreground/[0.05] border border-border/60 rounded-xl px-3 py-2 text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors min-h-20"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-200 block mb-2">
                      Owner Email (GITAM Email)
                    </label>
                    <Input
                      placeholder="e.g., 2023001154@gitam.in"
                      value={editFormData.ownerEmail}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, ownerEmail: e.target.value })
                      }
                      className="bg-foreground/[0.05] border-border/60 focus:border-primary"
                    />
                    <p className="text-xs text-muted-foreground/70 mt-1">
                      This user can see their own data. Leave empty if not needed.
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={() => handleUpdateProtection(entry.id)}
                      disabled={isSubmitting}
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      {isSubmitting ? "Saving..." : "Save Changes"}
                    </Button>
                    <Button onClick={handleCancelEdit} variant="outline" className="flex-1">
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                // Display Mode
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-foreground">
                      {entry.registration_number}
                    </h3>
                    <p className="text-muted-foreground text-sm mt-1">
                      {entry.protection_message}
                    </p>
                    {entry.owner_email && (
                      <p className="text-xs text-purple-400 mt-1">
                        📧 Self-access: {entry.owner_email}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground/70 mt-2">
                      Added: {new Date(entry.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleEditProtection(entry)}
                      className="p-2 text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors"
                      title="Edit protection"
                    >
                      <Edit2 className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleRemoveProtection(entry.id, entry.registration_number)}
                      className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Remove protection"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Stats */}
      {!loading && (
        <div className="bg-purple-600/10 border border-purple-500/30 rounded-lg p-4">
          <p className="text-sm text-foreground/80">
            <span className="font-semibold text-purple-400">{entries.length}</span> registration
            {entries.length !== 1 ? "s" : ""} protected
          </p>
        </div>
      )}
    </div>
  );
}

