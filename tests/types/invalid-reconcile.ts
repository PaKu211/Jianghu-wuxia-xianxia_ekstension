import {compareChatCheckpoint,captureChatCheckpoint,ChatBranchReconciler} from '../../src/ai/chat-reconcile.js';
import type {ChatCheckpoint,ReconcileHost,ReconcileRepository,ReconcileStorage} from '../../src/ai/reconcile-contracts.js';
declare const cp:ChatCheckpoint, host:ReconcileHost, repo:ReconcileRepository,storage:ReconcileStorage;
compareChatCheckpoint(host,{...cp,start:'0'});
compareChatCheckpoint(host,cp,{sealReply:1});
captureChatCheckpoint({...host,chatId:42});
new ChatBranchReconciler(repo,storage,'chat',{makeBranchId:()=>123});
new ChatBranchReconciler(repo,storage,'chat').assertUnconsumedTurn({chatId:'chat',userIndex:'0',userDigest:'x'});
