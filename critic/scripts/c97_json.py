# Critic run 97: CRITIC_REPORT.json from run 96's. Scored afresh (tested): uiUxPolish, naval, diplomacyWarDepth, stability, performance (rotation);
# the rest carried, their `fresh` left at run 96. Usage (from critic/): python scripts/c97_json.py
import json, datetime
j = json.load(open('CRITIC_REPORT.json')); c = open('c97_commit.txt').read().strip()
j['scores'].update({'uiUxPolish': 6, 'naval': 6, 'diplomacyWarDepth': 6, 'stability': 8, 'performance': 8})
j['commit'] = c; j['mode'] = 'focused'
for d in ['uiUxPolish', 'naval', 'diplomacyWarDepth', 'stability', 'performance']: j['fresh'][d] = {'run': 97, 'commit': c}
j['blocking'] = [
    {'id': 'R97-B1', 'title': 'A sea battle cannot be ordered by touch: a tap with ships picked drops the pick and orders nothing (naval, uiUxPolish)',
     'evidence': 'critic/c97_seaTouch.393_852_touch.log, critic/c97_seaTouch.852_393_touch.log, critic/c97_seaMeet.97413_393_852_touch_4.log, critic/c97_seaMeet.97417_734_343_touch_4.log, critic/shots/c97seaTouch_393x852_touch_1_afterEnemy.png; src/app/diorama/seaMain.ts orders only on button 2',
     'fix': 'With ships picked a tap is the order (enemy ship: aim; water: sail), as on the land page; a hint on touch says so. Seen fixed when c97_seaTouch.mjs 393 852 touch shows the picked ships aimed at the tapped enemy.'},
    {'id': 'R97-B2', 'title': 'An accepted battle can be fought again in the same hour without limit against the formations that just retreated: after the accepted first round, three more at one tick destroyed the rest of a 6,422-man division (diplomacyWarDepth)',
     'evidence': 'critic/c97_fight.97401_2560_1305_desk_JAP_20.log (rounds 2-4 at tick 481, China 3,635 -> 0, the game\'s own reckoning 0 lost), critic/c97_fight.97403_393_852_touch_JAP_20.log, critic/c97_abuse_97701.log; src/sim/systems/gameBattle.ts:117 against combat.ts:163',
     'fix': 'gameBattleOf leaves out formations on the retreat and offers no fight when a side is then empty, or one accepted result a battle an hour. Seen fixed when round 2 of AGAIN=4 c97_fight.mjs 97401 2560 1305 desk JAP 20 is not offered.'},
    {'id': 'R97-B3', 'title': 'The fleet that wins a sea battle fought by hand is returned as breaking off and retreats: 4 of 4, the desk among them (naval)',
     'evidence': 'critic/c97_seaMeet.97411_2560_1305_desk_4.log (winner 0, fleets 1468 and 1469 both breaks true; summary "Won ... Battle squadron 10 of 16 left retreating"), critic/c97_seaMeet.97413_393_852_touch_4.log, 97415, 97417, critic/shots/c97sea_97411_2560x1305_E_summary.png; src/app/diorama/seaBattle.ts 425-441',
     'fix': 'Call the battle over before that minute\'s break-off test, or leave the winner out of breaks. Seen fixed when c97_seaMeet.mjs 97411 2560 1305 desk 4 shows breaks false for the winning fleet.'},
]
j['timestamp'] = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
open('CRITIC_REPORT.json', 'w', newline='\n').write(json.dumps(j, indent=1) + '\n')
