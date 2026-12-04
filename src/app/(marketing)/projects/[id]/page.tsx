"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileQuestion,
  MapPin,
  TrendingUp,
  X,
} from "lucide-react";
import { PROJECTS } from "@/config/projects";

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const project = PROJECTS.find((p) => p.id === id);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const images = project?.images ?? [];

  return (
    <PageShell>
      <section className="container mx-auto px-4 py-12 max-w-4xl">
        <Button asChild variant="ghost" size="sm" className="mb-6 -ml-2 px-2 text-muted-foreground">
          <Link href="/projects">
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to Projects
          </Link>
        </Button>

        {!project ? (
          <div className="flex flex-col items-center text-center py-24">
            <FileQuestion className="h-10 w-10 text-muted-foreground mb-4" />
            <h1 className="text-xl font-semibold">Project not found</h1>
            <p className="mt-2 text-sm text-muted-foreground max-w-md">
              This project may have been removed, or the link is incorrect.
            </p>
            <Button asChild className="mt-6">
              <Link href="/projects">Browse all projects</Link>
            </Button>
          </div>
        ) : (
          <article>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <Badge
                variant={project.status === "Completed" ? "default" : project.status === "Ongoing" ? "secondary" : "outline"}
                className={
                  project.status === "Completed"
                    ? "bg-emerald-600 text-white"
                    : project.status === "Ongoing"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
                    : ""
                }
              >
                {project.status === "Completed" ? (
                  <CheckCircle2 className="h-3 w-3 mr-1 inline" />
                ) : (
                  <Clock className="h-3 w-3 mr-1 inline" />
                )}
                {project.status}
              </Badge>
              <Badge variant="outline">{project.category}</Badge>
            </div>

            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground leading-tight">
              {project.title}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-primary" />
                {project.location} · <strong className="text-foreground">{project.ward}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-primary" />
                {project.completionDate}
              </span>
            </div>

            {images.length > 0 && (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  className="relative block w-full aspect-[16/9] overflow-hidden rounded-xl border border-border/40 group"
                >
                  <Image
                    src={images[0]}
                    alt={project.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 896px"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    priority
                  />
                </button>

                {images.length > 1 && (
                  <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {images.slice(1).map((src, i) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setLightboxIndex(i + 1)}
                        className="relative aspect-[4/3] overflow-hidden rounded-lg border border-border/40 group"
                      >
                        <Image
                          src={src}
                          alt={`${project.title} photo ${i + 2}`}
                          fill
                          sizes="(max-width: 640px) 33vw, 25vw"
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-10">
              <h2 className="text-lg font-semibold text-foreground">About this project</h2>
              <p className="mt-3 text-base text-muted-foreground leading-relaxed">
                {project.description}
              </p>
            </div>

            <div className="mt-6 p-4 rounded-xl bg-muted/40 border border-border/40">
              <div className="font-semibold text-foreground flex items-center gap-1.5 text-sm">
                <TrendingUp className="h-4 w-4 text-emerald-600" /> Community Impact
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{project.impact}</p>
            </div>
          </article>
        )}
      </section>

      {project && lightboxIndex !== null && images.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute top-4 right-4 text-white/80 hover:text-white p-2"
            onClick={() => setLightboxIndex(null)}
          >
            <X className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                className="absolute left-2 sm:left-4 text-white/80 hover:text-white p-2 z-10"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + images.length) % images.length);
                }}
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                className="absolute right-2 sm:right-4 text-white/80 hover:text-white p-2 z-10"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % images.length);
                }}
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}

          <div className="relative w-full h-full max-w-5xl max-h-[85vh] m-4" onClick={(e) => e.stopPropagation()}>
            <Image
              src={images[lightboxIndex]}
              alt={`${project.title} photo ${lightboxIndex + 1}`}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>

          <div className="absolute bottom-4 text-white/70 text-xs">
            {lightboxIndex + 1} / {images.length}
          </div>
        </div>
      )}
    </PageShell>
  );
}
