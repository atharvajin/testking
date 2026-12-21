"use client";

import {useState} from 'react';
import Link from 'next/link';
import type {QuestionBankFile} from '@/lib/admin-types';
import {CreateMockFromBank} from '@/components/CreateMockFromBank';
import {ArchiveBankButton} from '@/components/ArchiveBankButton';

export default function QuestionBankTableRow({bank,uploadedLabel}:{bank:QuestionBankFile;uploadedLabel:string}){
  const [createdId,setCreatedId]=useState<string|null>(null);
  const imported=bank.status==='imported'||Boolean(createdId);
  return <tr>
    <td data-label="File"><b>{bank.file_name}</b>{bank.parse_error&&<span className="qb-error">{bank.parse_error}</span>}</td>
    <td data-label="Mock type">{bank.mock_type?<span>{bank.mock_type.replace('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}</span>:<span className="muted small">—</span>}</td>
    <td data-label="Difficulty">{bank.difficulty??'medium'}</td>
    <td data-label="Questions">{bank.question_count}</td>
    <td data-label="Status"><span className={'status '+(imported?'live':bank.status==='failed'?'blocked':'soon')}>{bank.archived_at?'Archived':imported?'Mock created':bank.status==='failed'?'Parse failed':'Ready'}</span></td>
    <td data-label="Uploaded">{uploadedLabel}</td>
    <td data-label="Action">
      {imported&&!bank.archived_at&&<Link className="btn btn-quiet btn-sm" href="/exams">View in Exams</Link>}
      {!bank.archived_at&&<ArchiveBankButton bankId={bank.id}/>}
      {!bank.archived_at&&!imported&&bank.status==='parsed'&&bank.question_count>0&&<CreateMockFromBank bank={bank} onCreated={setCreatedId}/>}
    </td>
  </tr>;
}
