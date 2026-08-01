"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  MapPin,
  Clock,
  Tag,
  ExternalLink,
  RefreshCw,
  Search,
  CalendarDays,
  PartyPopper,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SkeletonBox } from "@/components/ui/skeleton-loader";

function EventsPageSkeleton() {
  return (
    <div className="space-y-6 pb-20">
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox width={200} height={28} rounded="md" />
          <SkeletonBox width={250} height={16} rounded="sm" />
        </div>
        <div className="flex gap-2">
          <SkeletonBox width={90} height={36} rounded="md" />
          <SkeletonBox width={110} height={36} rounded="md" />
        </div>
      </div>

      {/* Search and filter skeleton */}
      <div className="flex flex-col sm:flex-row gap-4">
        <SkeletonBox width="100%" height={40} rounded="md" className="flex-1" />
        <div className="flex gap-2">
          {[...Array(4)].map((_, i) => (
            <SkeletonBox key={i} width={80} height={32} rounded="full" />
          ))}
        </div>
      </div>

      {/* Events grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="glass overflow-hidden">
            <SkeletonBox width="100%" height={180} rounded="none" />
            <div className="p-5 space-y-4">
              <SkeletonBox width="80%" height={20} rounded="sm" />
              <SkeletonBox width="100%" height={14} rounded="sm" />
              <SkeletonBox width="70%" height={14} rounded="sm" />
              <div className="flex items-center gap-4">
                <SkeletonBox width={100} height={14} rounded="sm" />
                <SkeletonBox width={80} height={14} rounded="sm" />
              </div>
              <SkeletonBox width="100%" height={36} rounded="md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface Event {
  id: string;
  title: string;
  description: string;
  date: string;
  time?: string;
  venue?: string;
  category?: string;
  registrationLink?: string;
  imageUrl?: string;
}

export default function EventsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const response = await fetch("/api/student/events");
      const data = await response.json();

      if (data.success || data.events) {
        setEvents(data.events || []);
        setSourceUrl(data.sourceUrl || "https://gevents.gitam.edu/eventcalender/");
      }
    } catch (error) {
      console.error("Error fetching events:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchEvents();
    setRefreshing(false);
  };

  // Get unique categories
  const categories = [...new Set(events.map(e => e.category).filter(Boolean))] as string[];

  // Filter events
  const filteredEvents = events.filter(event => {
    const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         event.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || event.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const openEventPortal = () => {
    window.open(sourceUrl, "_blank");
  };

  const openEventRegistration = (link: string) => {
    // Extract event base URL (up to event ID)
    const eventUrl = link.split("?")[0];
    window.open(eventUrl, "_blank");
  };

  if (loading) {
    return <EventsPageSkeleton />;
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <PartyPopper className="w-7 h-7 text-gitamrepo-blue" />
            Campus Events
          </h1>
          <p className="text-muted-foreground text-sm">Discover and register for GITAM events</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="border-border"
          >
            <RefreshCw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
            Refresh
          </Button>
          <Button
            onClick={openEventPortal}
            size="sm"
            className="bg-gitamrepo-blue text-black hover:bg-gitamrepo-blue/90"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Open Portal
          </Button>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-foreground/[0.04] border-border"
          />
        </div>
        {categories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            <Button
              variant={selectedCategory === null ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedCategory(null)}
              className={cn(
                selectedCategory === null && "bg-gitamrepo-blue text-black"
              )}
            >
              All
            </Button>
            {categories.map(category => (
              <Button
                key={category}
                variant={selectedCategory === category ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(category)}
                className={cn(
                  "flex-shrink-0",
                  selectedCategory === category && "bg-gitamrepo-blue text-black"
                )}
              >
                {category}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Events Grid */}
      {filteredEvents.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((event, index) => (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="glass overflow-hidden group hover:border-gitamrepo-blue/50 transition-colors"
            >
              {/* Event Image */}
              {event.imageUrl && (
                <div className="h-40 bg-gradient-to-br from-gitamrepo-blue/20 to-purple-500/20 relative overflow-hidden">
                  <img
                    src={event.imageUrl}
                    alt={event.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
              )}
              {!event.imageUrl && (
                <div className="h-32 bg-gradient-to-br from-gitamrepo-blue/20 to-purple-500/20 flex items-center justify-center">
                  <CalendarDays className="w-12 h-12 text-gitamrepo-blue/50" />
                </div>
              )}

              <div className="p-5 space-y-4">
                {/* Category Badge */}
                {event.category && (
                  <span className="inline-block px-2 py-1 text-xs font-medium rounded-full bg-gitamrepo-blue/20 text-gitamrepo-blue">
                    {event.category}
                  </span>
                )}

                {/* Title */}
                <h3 className="font-semibold text-lg line-clamp-2">{event.title}</h3>

                {/* Description */}
                <p className="text-sm text-muted-foreground line-clamp-3">{event.description}</p>

                {/* Details */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                    <span>{event.date}</span>
                  </div>
                  {event.time && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="w-4 h-4" />
                      <span>{event.time}</span>
                    </div>
                  )}
                  {event.venue && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="w-4 h-4" />
                      <span className="line-clamp-1">{event.venue}</span>
                    </div>
                  )}
                </div>

                {/* Register Button */}
                {event.registrationLink ? (
                  <Button
                    onClick={() => openEventRegistration(event.registrationLink!)}
                    className="w-full bg-gitamrepo-blue text-black hover:bg-gitamrepo-blue/90"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Register Now
                  </Button>
                ) : (
                  <Button
                    onClick={openEventPortal}
                    variant="outline"
                    className="w-full border-border"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    View Details
                  </Button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass p-12 text-center"
        >
          <CalendarDays className="w-16 h-16 mx-auto mb-4 text-muted-foreground/60" />
          <h3 className="text-lg font-semibold mb-2">
            {searchQuery ? "No Events Found" : "No Upcoming Events"}
          </h3>
          <p className="text-muted-foreground mb-6">
            {searchQuery 
              ? "Try adjusting your search query" 
              : "Check the events portal for the latest updates"
            }
          </p>
          <Button
            onClick={openEventPortal}
            className="bg-gitamrepo-blue text-black hover:bg-gitamrepo-blue/90"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Visit Events Portal
          </Button>
        </motion.div>
      )}

      {/* Quick Link */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass p-6"
      >
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <h3 className="font-semibold">Looking for more events?</h3>
            <p className="text-sm text-muted-foreground">
              Visit the GITAM Events Portal for complete event listings and registrations
            </p>
          </div>
          <Button
            onClick={openEventPortal}
            variant="outline"
            className="flex-shrink-0 border-gitamrepo-blue text-gitamrepo-blue hover:bg-gitamrepo-blue/10"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            gevents.gitam.edu
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
