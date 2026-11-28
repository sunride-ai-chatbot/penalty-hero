import test from 'node:test';import assert from 'node:assert/strict';
import {emptyStats,parseStats,recordKick,recordDuel,recordSurvival,recordTournament,recordDaily,dayKey,dayBefore,DAILY_KICKS,DAILY_PASS,dailyDone,canStillPass,recordPracticeDay,practiceDone} from '../src/core/stats.js';
test('stats: kicks, duels, streaks, survival and the cup',()=>{const s=emptyStats();recordKick(s,{iKick:true,how:'goal'});recordKick(s,{iKick:true,how:'save'});recordKick(s,{iKick:false,how:'save'});recordKick(s,{iKick:false,how:'goal'});
  assert.deepEqual([s.shots,s.goals,s.faced,s.saves],[2,1,2,1]);recordDuel(s,{won:true});recordDuel(s,{won:true});recordDuel(s,{won:false});recordDuel(s,{won:true});
  assert.deepEqual([s.played,s.wins,s.streak,s.bestStreak],[4,3,1,2]);assert.equal(recordSurvival(s,4),true);assert.equal(recordSurvival(s,3),false);assert.equal(s.survBest,4);assert.equal(s.survRuns,2);
  recordTournament(s,2);recordTournament(s,4);assert.deepEqual([s.tourPlayed,s.tourWins,s.tourBest],[2,1,4])});
test('daily challenge: only the first try of a day counts; a streak needs consecutive days',()=>{const s=emptyStats();assert.equal(dayBefore('2026-03-01'),'2026-02-28');assert.equal(dayBefore('2026-01-01'),'2025-12-31');
  assert.equal(recordDaily(s,'2026-11-24',3),true);assert.equal(recordDaily(s,'2026-11-24',5),false);assert.equal(s.daily.scores['2026-11-24'],3);
  recordDaily(s,'2026-11-25',4);assert.equal(s.daily.streak,2);recordDaily(s,'2026-11-27',5);assert.equal(s.daily.streak,1);assert.equal(s.daily.best,5);assert.equal(s.daily.total,12);assert.match(dayKey(),/^\d{4}-\d{2}-\d{2}$/)});
test('stats from storage: garbage is ignored, numbers are bounded',()=>{assert.deepEqual(parseStats('not json'),emptyStats());assert.deepEqual(parseStats(null),emptyStats());
  const s=parseStats(JSON.stringify({played:-5,wins:'7',goals:2.9,daily:{scores:{'2026-11-24':99,'x':3},last:'bad'}}));assert.equal(s.played,0);assert.equal(s.wins,7);assert.equal(s.goals,2);assert.equal(s.daily.scores['2026-11-24'],10,'ten kicks at most');assert.equal(s.daily.scores.x,undefined);assert.equal(s.daily.last,'')});

test('the daily challenge is ten kicks and eight goals; a day is done only when passed; old five-kick scores never count',()=>{
  assert.deepEqual([DAILY_KICKS,DAILY_PASS],[10,8]);const s=emptyStats();assert.equal(dailyDone(s,'2026-11-28'),false);
  recordDaily(s,'2026-11-27',5);assert.equal(dailyDone(s,'2026-11-27'),false,'a five-kick score of the old game is below the pass mark');
  recordDaily(s,'2026-11-28',8);assert.equal(dailyDone(s,'2026-11-28'),true);assert.equal(s.daily.best,8);recordDaily(s,'2026-11-29',10);assert.equal(s.daily.best,10);assert.equal(parseStats(JSON.stringify(s)).daily.scores['2026-11-29'],10)});
test('the run ends as soon as eight goals cannot be reached any more',()=>{
  assert.equal(canStillPass(0,2),true,'two misses: still eight kicks to take');assert.equal(canStillPass(0,3),false,'three misses: over');assert.equal(canStillPass(7,10),false,'seven of ten');assert.equal(canStillPass(8,10),true);assert.equal(canStillPass(6,8),true);assert.equal(canStillPass(5,8),false);
  /* a third miss ends it: with goals g after n kicks, n-g misses */
  let g=0,n=0,ended=null;for(const goal of [1,1,0,1,0,1,0]){n++;g+=goal;if(!canStillPass(g,n)){ended=n;break}}assert.equal(ended,7,'the third miss, on the seventh kick');});
test('the daily practice counts once a day; consecutive days build the streak, a gap restarts it; it is read back safely',()=>{
  const s=emptyStats();assert.equal(practiceDone(s,'2026-11-28'),false);assert.equal(recordPracticeDay(s,'2026-11-28'),true);assert.equal(recordPracticeDay(s,'2026-11-28'),false);assert.equal(practiceDone(s,'2026-11-28'),true);
  recordPracticeDay(s,'2026-11-29');recordPracticeDay(s,'2026-11-30');assert.equal(s.prac.streak,3);assert.equal(s.prac.bestStreak,3);recordPracticeDay(s,'2026-12-02');assert.equal(s.prac.streak,1);assert.equal(s.prac.bestStreak,3);assert.equal(s.prac.total,4);
  const back=parseStats(JSON.stringify(s));assert.deepEqual(back.prac,s.prac);const junk=parseStats(JSON.stringify({prac:{streak:-3,bestStreak:'x',last:'bad',days:{'2026-01-01':1,x:1}}}));assert.deepEqual(junk.prac,{last:'',streak:0,bestStreak:0,total:0,days:{'2026-01-01':1}});
  assert.deepEqual(parseStats(JSON.stringify({wins:2})).prac,emptyStats().prac,'old saved stats have no practice record yet')});
