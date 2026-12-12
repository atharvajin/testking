"use client";
import {useEffect,useRef,useState} from "react";
import dynamic from "next/dynamic";
import {usePathname} from "next/navigation";
import {OPEN_SEARCH_EVENT} from "@/components/SearchTrigger";
const SearchDialog=dynamic(()=>import("@/components/SearchDialog"),{ssr:false,loading:()=><div className="search-opening-feedback" role="status">Opening search…</div>});
export default function SiteSearch(){
  const path=usePathname();const [open,setOpen]=useState(false);const [mounted,setMounted]=useState(false);const opener=useRef<HTMLElement|null>(null);
  useEffect(()=>{setOpen(false);},[path]);
  useEffect(()=>{
    const show=()=>{if(path.startsWith("/exam/")||document.querySelector('[role="dialog"],dialog[open]'))return;opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setMounted(true);setOpen(true);};
    const shortcut=(event:KeyboardEvent)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"&&!event.altKey&&!event.repeat&&!event.isComposing&&!path.startsWith("/exam/")){event.preventDefault();if(open)setOpen(false);else show();}};
    window.addEventListener(OPEN_SEARCH_EVENT,show);window.addEventListener("keydown",shortcut);
    return()=>{window.removeEventListener(OPEN_SEARCH_EVENT,show);window.removeEventListener("keydown",shortcut);};
  },[path,open]);
  return mounted?<SearchDialog open={open} onOpenChange={setOpen} opener={opener}/>:null;
}
