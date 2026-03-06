"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Trash2, Plus, Search, AlertCircle, X, Edit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface ProtectionEntry {
  id: string;
  registration_number: string;
  protection_message: string;
  created_at: string;
}

export default function ProtectionListPage() {
  const [entries, setEntries] = useState<ProtectionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    regdno: "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Fetch protection list
  useEffect(() => {
    const fetchProtectionList = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/admin/protection-list");
        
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

  // Add or update protection
  const handleAddProtection = async () => {
    if (!formData.regdno.trim() || !formData.message.trim()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSubmitting(true);

      if (editingId) {
        // Update existing protection - support both message and registration_number changes
        const response = await fetch(`/api/admin/protection-list/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            protection_message: formData.message,
            registration_number: formData.regdno,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || "Failed to update protection");
        }

        const result = await response.json();
        setEntries(
          entries.map((e) =>
            e.id === editingId
              ? {
                  ...e,
                  protection_message: formData.message,
                  registration_number: formData.regdno,
                }
              : e
          )
        );
        toast({
          title: "Success",
          description: `Protection updated successfully`,
        });
      } else {
        // Add new protection
        const response = await fetch("/api/admin/protection-list", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            registration_number: formData.regdno,
            protection_message: formData.message,
          }),
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.message || "Failed to add protection");
        }

        const result = await response.json();
        setEntries([...entries, result.data]);
        toast({
          title: "Success",
          description: `Registration ${formData.regdno} added to protection list`,
        });
      }

      setFormData({ regdno: "", message: "" });
      setEditingId(null);
      setShowForm(false);
    } catch (error: any) {
      console.error("[ProtectionList] Add/Update error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to update protection list",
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
      console.log(`[ProtectionList] ID value: "${id}", ID length: ${id.length}`);

      const response = await fetch(deleteUrl, {
        method: "DELETE",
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

  // Edit protection
  const handleEditProtection = (entry: ProtectionEntry) => {
    setEditingId(entry.id);
    setFormData({
      regdno: entry.registration_number,
      message: entry.protection_message,
    });
    setShowForm(true);
  };

  // Cancel edit
  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({ regdno: "", message: "" });
    setShowForm(false);
  };

  const filteredEntries = entries.filter((entry) =>
    entry.registration_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Protection List</h1>
          <p className="text-gray-400 mt-1">
            Manage protected student registrations
          </p>
        </div>
        {!showForm && (
          <Button
            onClick={() => setShowForm(true)}
            className="bg-purple-600 hover:bg-purple-700"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Protection
          </Button>
        )}
      </div>

      {/* Add Protection Form */}
      {showForm && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-chitti-dark-light border border-purple-500/30 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-white">
              {editingId ? "Edit Protection" : "Add Protection"}
            </h2>
            <button
              onClick={handleCancelEdit}
              className="p-1 text-gray-400 hover:text-white transition-colors"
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
              value={formData.regdno}
              onChange={
                (e) =>
                  setFormData({ ...formData, regdno: e.target.value })
              }
              className="bg-chitti-dark border-white/10"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-200 block mb-2">
              Protection Message
            </label>
            <textarea
              placeholder="Message to show when others try to search this registration"
              value={formData.message}
              onChange={
                (e) =>
                  setFormData({ ...formData, message: e.target.value })
              }
              className="w-full bg-chitti-dark border border-white/10 rounded-md px-3 py-2 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-purple-600 min-h-24"
            />
            <p className="text-xs text-gray-500 mt-1">
              This message will be displayed instead of the student data
            </p>
          </div>

          <div className="flex gap-3">
            <Button
              onClick={handleAddProtection}
              disabled={isSubmitting}
              className="flex-1 bg-purple-600 hover:bg-purple-700"
            >
              {isSubmitting ? (editingId ? "Updating..." : "Adding...") : (editingId ? "Update Protection" : "Add Protection")}
            </Button>
            <Button
              onClick={handleCancelEdit}
              variant="outline"
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </motion.div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
        <Input
          placeholder="Search by registration number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="bg-chitti-dark border-white/10 pl-10"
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
          <AlertCircle className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-300">No Protected Registrations</h3>
          <p className="text-gray-500 mt-1">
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
              className="bg-chitti-dark-light border border-white/10 rounded-lg p-4 hover:border-white/20 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-white">
                    {entry.registration_number}
                  </h3>
                  <p className="text-gray-400 text-sm mt-1">
                    {entry.protection_message}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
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
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Stats */}
      {!loading && (
        <div className="bg-purple-600/10 border border-purple-500/30 rounded-lg p-4">
          <p className="text-sm text-gray-300">
            <span className="font-semibold text-purple-400">{entries.length}</span> registration
            {entries.length !== 1 ? "s" : ""} protected
          </p>
        </div>
      )}
    </div>
  );
}

