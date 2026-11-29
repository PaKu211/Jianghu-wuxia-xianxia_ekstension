import {dispatchManual,commitReviewed} from '../../src/ui/action-controller.js';
declare const manual: Parameters<typeof dispatchManual>[0];
declare const reviewed: Parameters<typeof commitReviewed>[0];
dispatchManual({...manual,payload:'WAIT'});
dispatchManual({...manual,actorId:42});
dispatchManual({...manual,isCurrent:()=>Promise.resolve(true)});
commitReviewed({...reviewed,review:{...reviewed.review,epoch:'1'}});
