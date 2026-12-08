import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { adAvailability, beginAd } from '@/lib/ads.functions';
import { readMining } from '@/lib/lumi-economy.functions';
import { AD_SDK,AD_ZONE,adPlayConfirmed,type AdPlacement } from '@/lib/ads';
import { getWebApp } from '@/lib/telegram';
export function useAds(placement:AdPlacement) {
  const [busy,setBusy]=useState(false),[pending,setPending]=useState(false);
  const start=useServerFn(beginAd),read=useServerFn(readMining),client=useQueryClient();
  const availability=useServerFn(adAvailability);
  const config=useQuery({queryKey:['rewarded-ad-availability'],queryFn:()=>availability(),staleTime:60000,retry:false});
  const showAd=async()=>{
    if(busy)return undefined;const initData=getWebApp()?.initData ?? '';
    if(!config.data?.available)throw new Error('Rewarded ads are not configured yet.');
    if(!initData)throw new Error('Open Utya from Telegram to watch rewarded ads.');
    setBusy(true);setPending(false);
    try {
      const getSdk=()=>(window as unknown as Record<string,((options:{ymid:string;requestVar:string})=>Promise<unknown>)|undefined>)[AD_SDK];
      if(!getSdk()) await new Promise<void>((resolve,reject)=>{
        const script=document.createElement('script');script.src='https://libtl.com/sdk.js';script.dataset['zone']=AD_ZONE;script.dataset['sdk']=AD_SDK;
        const timeout=setTimeout(()=>{script.remove();reject(new Error('Ad loading timed out.'));},15000);
        script.onload=()=>{clearTimeout(timeout);resolve();};script.onerror=()=>{clearTimeout(timeout);script.remove();reject(new Error('Ads are unavailable right now.'));};document.head.append(script);
      });
      const sdk=getSdk();if(!sdk)throw new Error('Ads are unavailable right now.');
      const view=await start({data:{initData,placement}});const previous=client.getQueryData<{adsWatched:number;extraAttempts?:number}>(['lumi-mining']) ?? {adsWatched:0};await sdk({ymid:view.id,requestVar:placement});
      // The SDK completion alone cannot authorize a financial entitlement.
      for(let attempt=0;attempt<6;attempt++){const state=await read({data:{initData}});client.setQueryData(['lumi-mining'],state);if(adPlayConfirmed(previous,state,placement)){toast.success(placement==='games'?'Ad confirmed. One extra play added.':'Ad confirmed.');return view.id;}await new Promise(resolve=>setTimeout(resolve,1500));}
      setPending(true);toast.info('Ad completed. Waiting for Monetag confirmation.');return undefined;
    }finally{setBusy(false);}
  };
  return {busy,pending,showAd,available:config.data?.available ?? false,checking:config.isPending};
}
