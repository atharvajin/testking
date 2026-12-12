"use client";
import type { ReactNode } from "react";
export const OPEN_SEARCH_EVENT = "ilovemocks:open-search";
export default function SearchTrigger({className,children,onOpen}:{className?:string;children:ReactNode;onOpen?:()=>void}) {
  return <button type="button" className={className} aria-label="Search website" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" onClick={()=>{onOpen?.();window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));}} onPointerEnter={()=>{void import("@/components/SearchDialog");}} onFocus={()=>{void import("@/components/SearchDialog");}}>{children}</button>;
}
