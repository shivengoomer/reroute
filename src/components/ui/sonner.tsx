"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:rounded-[16px] group-[.toaster]:border-black/[0.08] group-[.toaster]:bg-white group-[.toaster]:text-[#111111] group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-[#555555]",
          actionButton:
            "group-[.toast]:bg-[#111111] group-[.toast]:text-white",
          cancelButton:
            "group-[.toast]:bg-[#F0EDE8] group-[.toast]:text-[#111111]",
        },
      }}
      {...props}
    />
  );
}
