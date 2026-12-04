"use client";

import React, { useState } from "react";
import Image from "next/image";
import { SiteHeader, SiteFooter } from "@/components/site-chrome";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { PROJECTS } from "@/config/projects";

export default function ProjectsPage() {
  const [filter, setFilter] = useState<string>("All");

  const categories = [
    "All",
    "Roads & Transport",
    "Health & Sanitation",
    "Agriculture & Markets",
    "Education & Youth",
    "Power & Infrastructure",
  ];

  const filtered = PROJECTS.filter((p) => filter === "All" || p.category === filter);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Header */}
        <section className="bg-gradient-mesh border-b border-border/40">
          <div className="container mx-auto px-4 py-16 md:py-20 text-center">
            <Badge variant="outline" className="mb-3">
              Infrastructure & Development
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
              Capital Projects in the Local Government
            </h1>
            <p className="mt-3 text-muted-foreground max-w-2xl mx-auto text-base">
              Tracking completed and ongoing public infrastructure projects, road rehabilitations, healthcare interventions, and agrarian empowerments across our 10 wards.
            </p>
          </div>
        </section>

        {/* Content */}
        <section className="container mx-auto px-4 py-12 md:py-16">
          {/* Category Filter */}
          <div className="flex flex-wrap items-center gap-2 pb-3 mb-8">
            {categories.map((c) => (
              <Button
                key={c}
                variant={filter === c ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(c)}
                className="whitespace-nowrap text-xs font-medium"
              >
                {c}
              </Button>
            ))}
          </div>

          {/* Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((proj) => (
              <Link key={proj.id} href={`/projects/${proj.id}`} className="group block h-full">
                <Card className="overflow-hidden bg-gradient-card border-border/40 hover:shadow-elegant transition-all h-full flex flex-col">
                  {proj.images && proj.images.length > 0 ? (
                    <div className="relative aspect-[16/9] overflow-hidden">
                      <Image
                        src={proj.images[0]}
                        alt={proj.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/9] bg-gradient-mesh flex items-center justify-center p-6">
                      <h3 className="font-bold text-base md:text-lg text-foreground leading-snug text-center">
                        {proj.title}
                      </h3>
                    </div>
                  )}

                  <div className="p-5 flex flex-col gap-3 flex-1">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={proj.status === "Completed" ? "default" : proj.status === "Ongoing" ? "secondary" : "outline"}
                        className={
                          proj.status === "Completed"
                            ? "bg-emerald-600 text-white"
                            : proj.status === "Ongoing"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                            : ""
                        }
                      >
                        {proj.status === "Completed" ? (
                          <CheckCircle2 className="h-3 w-3 mr-1 inline" />
                        ) : (
                          <Clock className="h-3 w-3 mr-1 inline" />
                        )}
                        {proj.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-mono">{proj.completionDate}</span>
                    </div>

                    {proj.images && proj.images.length > 0 && (
                      <h3 className="font-bold text-base text-foreground leading-snug">{proj.title}</h3>
                    )}

                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="truncate">{proj.location} · <strong className="text-foreground">{proj.ward}</strong></span>
                    </div>

                    <div className="mt-auto pt-2 flex justify-between items-center text-xs">
                      <span className="text-muted-foreground">{proj.category}</span>
                      <span className="text-primary font-medium inline-flex items-center gap-1 group-hover:underline">
                        View project <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
