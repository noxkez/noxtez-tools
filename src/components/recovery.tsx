"use client";
import { useState } from "react";
import { RotateCcw, Sparkles, Star } from "lucide-react";
import styles from "./recovery.module.css";

function flip(board:number,cell:number){
  return Array.from({length:9},(_,i)=>i).reduce((mask,i)=>
    Math.abs(i%3-cell%3)+Math.abs(Math.floor(i/3)-Math.floor(cell/3))<=1 ? mask^(1<<i):mask,board);
}
const puzzles=[[0,4,8],[1,3,5,7],[2,4,5,6,8],[0,1,3,4,7,8]].map(cells=>cells.reduce(flip,511));

export default function Recovery({retry}:{retry?:()=>void}) {
 const [round,setRound]=useState(0);
 const [moves,play]=useState<number[]>([]);
 const board=moves.reduce(flip,puzzles[round]);
 const won=board===511;
 return <section className={styles.wrap}>
   <div>
    <strong>{retry?"Connection interrupted":"404 / Missing page"}</strong>
    <h1>{retry?"We couldn’t load this view.":"Page unavailable"}</h1>
    <p>{retry?"Try again to reopen the workspace.":"The link may have changed or the tool may be unavailable."}</p>
    <div className={styles.actions}>
     {retry && <button onClick={retry}>Try again</button>}
     <a href="/tools">Browse available tools</a><a href="/">Home</a>
    </div>
   </div>
   <div className={styles.game}>
    <h2><Sparkles aria-hidden/> Star switch</h2>
    <p>Light all nine stars. Each tap flips a star and its neighbors above, below and beside it.</p>
    <div className={styles.board}>
     {Array.from({length:9},(_,i)=><button key={i} disabled={won} aria-label={"Star "+(i+1)} aria-pressed={!!(board&(1<<i))} onClick={()=>play(prev=>[...prev,i])}><Star aria-hidden fill="currentColor"/></button>)}
    </div>
    <div className={styles.actions}><span role="status">{won?"Solved! ":""}Moves · {moves.length}</span>
    {!won && <button disabled={!moves.length} onClick={()=>play(moves.slice(0,-1))}>Undo</button>}
    <button onClick={()=>{if(won)setRound((round+1)%puzzles.length);play([])}}><RotateCcw size={16}/>{won?"Next puzzle":"Reset"}</button></div>
   </div>
 </section>
}
