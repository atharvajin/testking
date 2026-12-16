"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {questionMediaParts,hasFullCredit,XAT_FULL_CREDIT} from "@/lib/question-media";

function OriginalImage({src,width,height}:{src:string;width:number;height:number}) {
  const [failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
  const [enlarged,setEnlarged]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const original=useRef<HTMLImageElement>(null);
  useEffect(()=>{
    // An SSR/preloaded image may have failed before hydration attached onError.
    if(original.current?.complete&&original.current.naturalWidth===0)setFailed(true);
  },[src,retry]);
  return <span className="question-source-image">
    {failed?<span className="notice error" role="alert">The original question image could not load. Check your connection, then <button type="button" className="btn btn-quiet btn-sm" onClick={()=>{setRetry(value=>value+1);setFailed(false);}}>Retry image</button></span>:
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={original} key={retry} src={src+(retry?`?retry=${retry}`:"")} width={width} height={height} alt="Original XAT paper content, including any formulas, diagrams and source answer choices." loading="eager" decoding="async" onError={()=>setFailed(true)}/>}
    {!failed&&<button type="button" className="question-image-expand" onClick={()=>setEnlarged(true)}>Enlarge question image</button>}
    {enlarged&&createPortal(<dialog className="question-image-dialog" aria-label="Enlarged original question" ref={element=>{dialog.current=element;if(element&&!element.open)element.showModal();}} onClose={()=>setEnlarged(false)}>
      <button type="button" className="question-image-expand" autoFocus onClick={()=>dialog.current?.close()}>Close enlarged image</button>
      <p>Scroll across the original image to read small formulas and labels.</p>
      <img src={src} width={width} height={height} alt="Enlarged original XAT question" style={{width,maxWidth:"none",height:"auto"}}/>
    </dialog>,document.body)}
  </span>;
}

/** Ordinary text remains React-escaped. Only the internal, local asset syntax renders images. */
export default function QuestionContent({text}:{text:string}) {
  return <>{hasFullCredit(text)&&<span className="notice question-award">Cancelled question: full credit is awarded to everyone, including unanswered responses.</span>}{questionMediaParts(text.replaceAll(XAT_FULL_CREDIT,"")).map((part,index)=>part.kind==="text"
    ? <span key={index}>{part.text}</span>
    : <OriginalImage key={part.src+index} {...part}/>)}</>;
}
