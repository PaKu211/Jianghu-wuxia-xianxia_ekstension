# E3 — Skill learning and The First Lesson

## Learn after character creation

The three character-creation selections are starting skills. A character can now acquire access to every one of the58 explicitly supported practice skills after creation.

**Study materials cost20 Spirit Stones and16 ticks per new skill.** This is a local Jianghu rule, not an authored shop inventory or a promise that a particular NPC teaches the skill. The action is manual and one-time per skill. The skill starts at earned level0; its existing training action then earns practice normally. Trait and equipment prerequisites continue to use the existing source profile.

Learning does not award the skill’s character-creation items. In particular, late Commerce does not create200 Spirit Stones, and late Alchemy does not create an Alchemy Cauldron. Tools still have to be owned and equipped where an existing production rule requires them. Learning also grants no automatic character XP, ability points, traits, Qi, or realm change. A newly learned internal skill can be studied theoretically by a mortal without opening their meridians.

The original starting skills and the character’s origin remain immutable. A separate `skillLearning` ledger records acquisitions, their timing and total tuition. Practice, ability prerequisites, cultivation and production consider the combined initial and acquired access. Historical saves with no ledger keep their previous state and event semantics. Forgetting skills or resetting spent progression is not part of this feature; acquiring another skill removes the need to erase a previous choice.

Explicit commands such as `train Alchemy` and `latih Commerce` recognize acquired skills through the existing reviewed training flow. These clear commands can be parsed locally without an AI provider call. The bounded GM practice list also includes acquired access; paid acquisition itself remains a manual action.

The58 supported names are the existing four basic,24 extended and30 generalized practice mappings. Access to a skill does not imply that every narrative use, craft recipe or advanced ability described by the world has a mechanical implementation.

## Finish the academy’s introductory chapter

**The First Lesson** is available to a White Jade Initiate using a source v4 profile. It follows the authored public premise: Headmaster Liang teaches Qi Circulation at White Jade Academy, the student practices with Disciple Yeon-Ah, then returns to name their Dao.

1. Meet **Headmaster Liang** in **White Jade Academy / Lecture Hall** and accept the lesson. Acceptance takes1 tick and tracks the quest.
2. Study with Liang. This takes8 ticks and awards one ordinary Qi Circulation practice session. If the skill was omitted at creation, this specific tutorial teaches access without tuition or starting-item grants. A character who already knows it receives the practice session only. The lesson cannot be repeated for additional training.
3. Meet **Disciple Yeon-Ah**, whose authored home area is **Meditation Gardens**, and complete a controlled practice bout after the lesson. Her displayed simulated position determines where she is currently available. The8-tick practice bout is nonlethal; either practice outcome is sufficient. It records no canon defeat and does not injure the historical Training Disciple.
4. Return to Liang at Lecture Hall and declare a personal Dao in1–80 characters. Closing the lesson takes1 tick. The declaration records the player’s chosen direction and grants no new trait, technique or numerical power.

The fixed lesson/bout/closing actions take18 ticks, plus meetings, walking and any wait for an NPC. Every command is explicit; AI narration and manually typed claims of victory cannot complete a stage.

### Survival Jade and narrative rewards

The authored quest narrative presents the Jianghu Survival Jade at the lesson’s conclusion. The White Jade Initiate story already grants one at character creation. E3 recognizes that previously issued item and **does not duplicate it**. The closing text acknowledges Liang’s explanation of face and Victory Second Wind; it does not introduce new automatic regeneration, victory healing, face currency or a second mechanical reward.

Quest progress records actual acceptance, lesson, later spar and completion revisions/ticks. An older practice bout cannot be reused as proof for a later lesson. Returning after additional bouts is allowed, while the completed receipt preserves the bout used at completion. The ledger is saveable in both V1 and V2 and participates in semantic replay and branch validation.

Narrator context receives the verified phase and the already-issued reward status. A short excerpt of the player’s Dao is quoted as data; host macros and prompt delimiters are escaped. The full declaration remains in the save and interface. It is not an instruction to the narrator or authority to modify the character.

White Jade Academy is an origin location with a one-way departure in the supported map. Finish this chapter before leaving if you want to complete it: the current civilian transit/walking graph does not provide a return route into the Academy.

## Boundaries

This completes one authored introductory chapter. Other story starts retain their existing quest presentation and any separately implemented local jobs; this release does not imply mechanical completion of the full188-quest world.

Uncultivated origins retain zero usable Qi and their original root/background/physique. Neither learning nor this academy chapter implements a damaged-root treatment or first-awakening pathway. Paid skill learning is compatible with remaining mortal indefinitely.

Numerical learning costs, lesson duration and the single practice-session award are versioned local policy. Authored story identities, exact locations, original grants, public registry and raw world data are unchanged.

## Verification

The E3 learning suite covers late Commerce/Alchemy without duplicate grants, learned-skill practice, recovering an omitted Qi Circulation choice through cultivation, permanent mortal zero-Qi, strict manual commands and payloads, invalid acquisitions, hostile rehashed events, V1/V2 import, branch forks and a frozen alpha.76 state/event hash fixture.

The First Lesson suite covers the public source mapping, a fresh zero-purse character completing the full chapter, a character who already selected Qi Circulation, one-time training, presence and stage order, old-bout rejection, bounded Dao declarations, duplicate-reward forgery, replay, both save formats and a branch fork before completion.
