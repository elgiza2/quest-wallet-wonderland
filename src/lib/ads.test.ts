import {describe,it,expect} from 'vitest';
import {AD_ZONE,AD_SDK,isConfirmedAdEvent,adPlayConfirmed} from './ads';
import {qualifiesReferral} from './referral-qualification';
describe('requested ad and referral rules',()=>{
 it('uses zone 12414832 and its SDK function',()=>{expect(AD_ZONE).toBe('12414832');expect(AD_SDK).toBe('show_12414832');});
 it('qualifies after account verification without requiring a withdrawal',()=>{expect(qualifiesReferral({verifiedAt:'2026-12-03T18:00:00Z',withdrawn:false})).toBe(true);expect(qualifiesReferral({verifiedAt:null,withdrawn:true})).toBe(false);});
 it('counts confirmed impressions, not clicks',()=>{expect(isConfirmedAdEvent('impression','valued')).toBe(true);expect(isConfirmedAdEvent('impression','non_valued')).toBe(true);expect(isConfirmedAdEvent('click','valued')).toBe(false);});
 it('confirms one added play only when the server reports both the view and extra attempt',()=>{
   const previous={adsWatched:2,extraAttempts:4};
   expect(adPlayConfirmed(previous,{adsWatched:3,extraAttempts:5},'games')).toBe(true);
   expect(adPlayConfirmed(previous,{adsWatched:2,extraAttempts:4},'games')).toBe(false);
   expect(adPlayConfirmed(previous,{adsWatched:3,extraAttempts:4},'games')).toBe(false);
 });
});
