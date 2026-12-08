import { describe, expect, it } from 'vitest';
import { attemptsRemaining, dropTargets, memoryDeck, memoryResult, replayDrop, replayMemory } from './arcade';
describe('new arcade replays',()=>{
  it('rewards only collected safe crystals and applies danger penalties',()=>{
    const targets=dropTargets(123), safe=targets.find(t=>!t.danger), danger=targets.find(t=>t.danger);
    if(!safe || !danger) throw new Error('Fixture needs both target types');
    expect(replayDrop(123,[safe.spawn*100+safe.id],1800).score).toBe(10);
    const inputs=[safe,danger].sort((a,b)=>a.spawn-b.spawn).map(t=>t.spawn*100+t.id);
    expect(replayDrop(123,inputs,1800).score).toBe(0);
  });
  it('rejects collecting the same crystal twice',()=>{
    const target=dropTargets(12)[0]; if(!target) throw new Error('Missing fixture');
    expect(()=>replayDrop(12,[target.id,target.id],1800)).toThrow();
  });
  it('requires a completed 30-second drop game',()=>expect(()=>replayDrop(1,[],1799)).toThrow());
  it('rejects crystals before they appear',()=>expect(()=>replayDrop(1,[59],1800)).toThrow());
  it('verifies all eight memory pairs',()=>{
    const deck=memoryDeck(123),inputs:number[]=[];
    for(let symbol=0;symbol<8;symbol++) deck.forEach((s,i)=>{if(s===symbol)inputs.push(i);});
    expect(replayMemory(123,inputs,900)).toEqual({score:160,over:true});
    expect(memoryResult(123,inputs).matched.size).toBe(16);
  });
  it('rejects opening the same card twice in a pair',()=>expect(()=>replayMemory(1,[0,0],100)).toThrow());
  it('allows partial score only at the 60-second timeout',()=>{
    expect(replayMemory(1,[],3599).over).toBe(false);
    expect(replayMemory(1,[],3600)).toEqual({score:0,over:true});
  });
  it('provides three free plays per UTC day plus purchased attempts',()=>{
    expect(attemptsRemaining({attemptsDay:'2026-12-07',attemptsUsed:3,extraAttempts:5},'2026-12-07')).toBe(5);
    expect(attemptsRemaining({attemptsDay:'2026-12-07',attemptsUsed:3,extraAttempts:5},'2026-12-08')).toBe(8);
  });
});