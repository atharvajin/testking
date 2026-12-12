"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
export default function BackToTop() {
  const path=usePathname();
  const [visible,setVisible]=useState(false);
  useEffect(()=>{const update=()=>setVisible(window.scrollY>600);update();window.addEventListener("scroll",update,{passive:true});return()=>window.removeEventListener("scroll",update);},[path]);
  if(!visible||path.startsWith("/exam/")||path.startsWith("/admin"))return null;
  return <button className="back-to-top icon-btn" aria-label="Back to top" onClick={()=>{window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});document.querySelector<HTMLElement>("#main-content")?.focus({preventScroll:true});}}><ArrowUp aria-hidden="true"/></button>;
}
