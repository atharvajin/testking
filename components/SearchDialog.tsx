"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, BookOpen, CalendarDays, FileQuestion, GraduationCap, LayoutDashboard, NotebookPen, SearchX, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { filterSearchResults, SEARCH_SHORTCUTS, type SearchResult } from "@/lib/search-results";
import { loadPublicSearchIndex } from "@/lib/search-client";

const GROUPS = [["Exam", "Exams"], ["Mock", "Mock tests"], ["Guide", "Guides"], ["Workspace", "Your workspace"], ["Page", "Useful pages"]] as const;
function ResultIcon({result}:{result:SearchResult}) {
  const Icon=result.kind==="Exam"?GraduationCap:result.kind==="Mock"?FileQuestion:result.kind==="Guide"?BookOpen:result.href==="/calendar"?CalendarDays:result.href==="/notebook"?NotebookPen:LayoutDashboard;
  return <Icon aria-hidden="true"/>;
}

export default function SearchDialog({open,onOpenChange,opener}:{open:boolean;onOpenChange:(open:boolean)=>void;opener:RefObject<HTMLElement|null>}) {
  const router=useRouter();const input=useRef<HTMLInputElement>(null);const navigating=useRef(false);
  const [selected,setSelected]=useState("");const [query,setQuery]=useState("");const [entries,setEntries]=useState<SearchResult[]>(SEARCH_SHORTCUTS);const [loading,setLoading]=useState(true);const [failed,setFailed]=useState(false);const [retry,setRetry]=useState(0);const [viewport,setViewport]=useState<number|null>(null);
  useEffect(()=>{if(open){setQuery("");navigating.current=false;}},[open]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();let active=true;setLoading(true);setFailed(false);
    void loadPublicSearchIndex(controller.signal,retry>0).then(data=>{if(active)setEntries(data);}).catch(()=>{if(active)setFailed(true);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;controller.abort();};
  },[open,retry]);
  useEffect(()=>{
    if(!open)return;
    const visual=window.visualViewport;const measure=()=>setViewport(visual?.height??window.innerHeight);measure();visual?.addEventListener("resize",measure);window.addEventListener("resize",measure);
    return()=>{visual?.removeEventListener("resize",measure);window.removeEventListener("resize",measure);};
  },[open]);
  const searching=query.trim().length>0;
  const results=useMemo(()=>searching?filterSearchResults(query,entries,30):[...entries.filter(e=>e.kind==="Exam").slice(0,4),...SEARCH_SHORTCUTS],[query,entries,searching]);
  useEffect(()=>{setSelected(GROUPS.flatMap(([kind])=>results.filter(e=>e.kind===kind))[0]?.href??"");},[query,entries]);
  const select=(href:string)=>{navigating.current=true;onOpenChange(false);router.push(href);};
  const returnFocus=()=>navigating.current?false:opener.current?.getClientRects().length?opener.current:document.querySelector<HTMLElement>(".menu-btn");
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="site-search-dialog" showCloseButton={false} initialFocus={input} finalFocus={returnFocus} style={viewport?{"--search-viewport-height":`${viewport}px`} as CSSProperties:undefined}>
      <DialogHeader className="site-search-dialog-header">
        <div><DialogTitle>Search iLoveMocks</DialogTitle><DialogDescription>Find a mock, an exam guide or your next step.</DialogDescription></div>
        <DialogClose render={<Button variant="ghost" size="icon" aria-label="Close search"/>}><X aria-hidden="true"/></DialogClose>
      </DialogHeader>
      <Command shouldFilter={false} value={selected} onValueChange={setSelected} loop label="Website search" className="site-search-command">
        <CommandInput ref={input} aria-label="Search exams, mocks and guides" placeholder="Try CMAT, SSC GD or syllabus…" value={query} onValueChange={setQuery} maxLength={120}/>
        <div className="site-search-status" role="status" aria-live="polite">{loading?<><Spinner/>Loading available mocks…</>:searching?`${results.length} result${results.length===1?"":"s"}`:"Jump back into your preparation"}</div>
        {failed&&<Alert className="site-search-error"><AlertDescription>Mocks couldn’t load. You can still open the pages below. <Button variant="link" onClick={()=>setRetry(n=>n+1)}>Try again</Button></AlertDescription></Alert>}
        <CommandList className="site-search-dialog-results" aria-busy={loading}>
          {!loading&&<CommandEmpty><Empty><EmptyHeader><EmptyMedia variant="icon"><SearchX aria-hidden="true"/></EmptyMedia><EmptyTitle>No matches for “{query}”</EmptyTitle><EmptyDescription>Try an exam name, “syllabus” or a shorter phrase.</EmptyDescription></EmptyHeader><Button variant="outline" onClick={()=>{setQuery("");input.current?.focus();}}>Clear search</Button></Empty></CommandEmpty>}
          {GROUPS.map(([kind,label])=>{const group=results.filter(e=>e.kind===kind);return group.length?<CommandGroup key={kind} heading={!searching&&kind==="Page"?"Quick access":label}>{group.map(result=><CommandItem key={result.href} value={result.href} onSelect={()=>select(result.href)}><span className="search-result-icon"><ResultIcon result={result}/></span><span className="search-result-copy"><span className="search-result-title">{result.title}</span><span className="search-result-description">{result.description}</span></span><CommandShortcut><ArrowUpRight aria-hidden="true"/></CommandShortcut></CommandItem>)}</CommandGroup>:null;})}
        </CommandList>
      </Command>
      <Separator/>
      <div className="site-search-dialog-footer"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate <kbd>↵</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div>
    </DialogContent>
  </Dialog>;
}
