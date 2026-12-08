"use client";

import {useState} from "react";
import StudioIcon from "@/components/StudioIcon";

export default function PracticePreview() {
  const [selected,setSelected]=useState<number|null>(null);
  const [checked,setChecked]=useState(false);
  const options=["12 seconds","10 seconds","14 seconds","16 seconds"];

  return <div className="studio-preview">
    <div className="preview-chrome"><span><i aria-hidden="true"/>Practice preview</span><span>Try it here</span></div>
    <div className="preview-workspace">
      <div className="preview-meta"><span>Quantitative aptitude</span><span className="preview-question-count">Question 14 <span>/ 60</span></span></div>
      <fieldset className="preview-question">
        <legend>A 350 m train travels at 90 km/h. How long does it take to pass a pole?</legend>
        <div className="preview-options">
          {options.map((option,index)=><label key={option} className={`preview-option${selected===index?" is-selected":""}${checked&&index===2?" is-correct":""}${checked&&selected===index&&index!==2?" is-incorrect":""}`}>
            <input type="radio" name="preview-answer" value={index} checked={selected===index} onChange={()=>{setSelected(index);setChecked(false);}}/>
            <span className="preview-letter" aria-hidden="true">{String.fromCharCode(65+index)}</span><span>{option}</span>
            {checked&&index===2&&<StudioIcon name="check"/>}
          </label>)}
        </div>
      </fieldset>
      <div className="preview-bottom"><span>No timer. Just a little warm-up.</span><button type="button" className="btn btn-pen" disabled={selected===null} onClick={()=>setChecked(true)}>Check answer</button></div>
      <div className={`preview-insight${checked?" is-revealed":""}`} role="status" aria-live="polite">
        {checked?<><StudioIcon name="check"/><div><strong>{selected===2?"Exactly right. 14 seconds.":"The answer is 14 seconds."}</strong><p>90 km/h = 25 m/s. Divide 350 by 25 to get the time.</p></div></>:<><StudioIcon name="daily"/><div><strong>There’s more to a mock than a score.</strong><p>Understand the concept behind every answer.</p></div></>}
      </div>
    </div>
  </div>;
}
