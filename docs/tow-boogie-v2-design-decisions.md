# Tow Boogie V2 – motor pod position, depth and prop spacing (foil.zone research)

Research date: 2026-11. Sources: foil.zone tow boogie threads, with emphasis on **Strongarm** (Mark, designer of Zerotow) and *Tow boogie general design* (topic 20560). Links use the form `https://foil.zone/t/{topic}/{post}`.

Tags: **(tested)** = on-water experience, **(measured)** = a number the builder reported, **(opinion)** = advice or speculation that hasn't been tested. Lines marked **[analysis]** are my own reasoning, not forum content.

## Summary

Builds that work cluster tightly on three of the four main dimensions:

- **Prop spacing:** twin props run close together, about 180–240 mm centre-to-centre and inside the hull outline. Strongarm: "bring the props as close together as possible on the center line". Every builder who went wider reported flipping, squirrelly handling or one-sided ventilation.
- **Prop depth:** prop shafts sit about 170–250 mm below the hull bottom. Deeper keeps thrust in chop but lifts the nose.
- **Tow point:** as low as possible, at or just under the waterline, on a bar behind the transom. A longer bar is the most commonly reported cure for flipping and nose-up.
- **Weight:** working craft are 25–30 kg, carried low and forward of the mid-point.

Fore–aft pod position is the least agreed. Working twins have props anywhere from about 280 mm from the tail to about mid-length. Too far aft tends to cause porpoising and nose lift; too far forward causes early cavitation and submarining.

Compared with this consensus, V2's **fore–aft position (props about 340 mm from the transom) is fine**. Its **prop spacing (340 mm c-c) is too wide**, and its **depth (pod top 45 mm below the hull, so the shaft is only about 75 mm down) is far too shallow**. With the usual 140–156 mm props, the blade tips would almost touch the hull.

## Recommendations for Tow Boogie V2

1. **Prop depth:** put the prop shaft centre **180 mm below the hull bottom** to start, with the strut adjustable over **150–230 mm**.
   - That means the pod top about 145 mm below the hull, not 45 mm.
   - Tip clearance is then about 100 mm with a 150 mm prop.
   - If the nose lifts, go shallower. If it ventilates in chop, go deeper.
2. **Prop spacing:** run **220 mm c-c (Y ±110)**, adjustable over **200–250 mm**.
   - The minimum is prop diameter plus about 50 mm of tip gap.
   - Keep the blades well inside the hull outline so the craft can't hit you with a prop when it comes back.
3. **Fore–aft position:** keep the props **about 340–400 mm forward of the transom** (26–31 % of length).
   - Slot the mount so it can move ±60 mm.
   - Keep the masts aft of the enclosure (X < 460) if they end up inside the channel's width.
   - Move forward only if nose-up or porpoising can't be fixed with the tow point, trim tabs or tilt.
4. **Thrust angle:** start with the motors tilted **2° "down"**. The shim is thicker at the back, so the prop end sits lower than the pod nose. The wash goes slightly down and aft, which pushes the stern up and the bow down (forum convention, 20560/238 and /241). Make reversible shims for 0°, −2.5° and −5°, and confirm the direction on the water, because one report (Foiled1) may use the opposite sign.
5. **Rotation:** use counter-rotating props with the **blade tops turning outward** (starboard prop clockwise, seen from astern).
6. **Tow point:**
   - Put it on the centreline, **at the waterline to about 80 mm under it**, at the end of a stiff bar that extends **0–300 mm behind the transom**.
   - Start with the bar about 180 mm out, which puts the tow point about 520 mm behind the props.
   - Use at least a 4 mm stainless eye or a bolted M8 eye, with the load spread through a plate.
7. **Battery and CoG:**
   - Keep the battery low and forward of mid-length. Slide it to the forward end of the enclosure first.
   - Aim for a static CoG around **X 600–700** (46–54 % from the transom), with ±100 mm of adjustment.
   - Don't use extra forward ballast as a fix.
8. **Transom and tabs:**
   - Give the transom a **sharp edge with no step**.
   - Have **10 mm corner trim tabs or rubber flaps** ready to bolt on, and start small.
9. **Mass:** aim for **20–28 kg** all-up. Under about 12 kg was reported as too light.
10. **No fins or rudder to start.** If it wanders at speed, add a low foam rib or half-noodle on the centreline.
11. **Seal every penetration.** Run cables inside the strut and seal them at the hull. Any open hole must be *behind* the props.
12. **Props:** use **140–156 mm thin-blade** props (FD-clone or folding aluminium 3-blade) rather than thick printed 2-blade ones. Fit nose cones to the pods.
13. **Driving:** ease off the throttle before differential turns, and don't build for "turning on a dime", because the craft will catch the rope.

| Parameter | V2 now | Forum range (working builds) | Start value |
|---|---|---|---|
| Prop c-c | 340 mm | 180–290 mm (wide ones flipped) | 220 mm |
| Prop shaft below hull | ~75 mm | 170–250 mm | 180 mm |
| Prop (or pod centre) to transom | ~340 mm | 50 mm (single) / 280–635 mm (twin) | 340–400 mm |
| Tow point | transom, low | waterline to −100 mm, 150–520 mm behind props | waterline, 520 mm behind props |
| Mass | 15–30 kg | 25–30 kg | 20–28 kg |

## 1. Pod fore–aft position

- **Strongarm, single motor on a bodyboard (tested):**
  - The prop goes "approx 50mm inboard from rear of the board", with the tow point about 150 mm behind it at water level. If the motor is too far forward, "the moment of inertia is too low… will cause the board to fish tail" ([17824/28](https://foil.zone/t/17824/28)).
  - It "wants to nose up when taking off", so put weight forward ([17824/30](https://foil.zone/t/17824/30)). jenz confirmed the fishtailing and cured it with fins ([17824/38](https://foil.zone/t/17824/38), [/39](https://foil.zone/t/17824/39)).
  - Strongarm on a forward motor: it pulls "like a tug boat" and still steers ([17205/107](https://foil.zone/t/17205/107)). Turning the 65161 around to test an extreme-forward position "worked ok", but the missing nose cone caused cavitation ([13006/89](https://foil.zone/t/13006/89)).
- **Jesserosco, twin (tested):**
  - With the motors too far back it "liked to porpoise a lot"; "between 1/3 and 1/2 from the back worked much better" ([19048/101](https://foil.zone/t/19048/101)).
  - On a 5'8": "24-25 inches from the tail to the center of the motor pod" ([19048/246](https://foil.zone/t/19048/246)).
  - On a bodyboard with a light 27 L riding board the motors breached, so he suggests the motors "about 1/2 way up", forward-heavy ([19048/103](https://foil.zone/t/19048/103), [/113](https://foil.zone/t/19048/113)).
- **rttn, Radbug 41.5" (measured):** motor axles 29 cm apart, motor cable entry 34 cm from the stern ([20560/23](https://foil.zone/t/20560/23)).
- **Etienne, 4'6":** 300 mm from the back of the prop to the tail, giving "a good trim unloaded and during ride" ([20560/20](https://foil.zone/t/20560/20), [/27](https://foil.zone/t/20560/27)).
- **kkolli (tested, track-box trials):** "Behind the center the nose gets pushed out of the water, to much in front causes early cavitation" ([20560/28](https://foil.zone/t/20560/28)).
- **nekitesurfing (tested):**
  - v2 moved the masts "very near the mid point of the board", together with a new hull and props: "huge difference" ([20560/211](https://foil.zone/t/20560/211)).
  - v3 has motors "only 11" from the rear" (280 mm) with 2° down shims and 1 cm tabs, and is "rock solid in surf" ([20560/335](https://foil.zone/t/20560/335)).
- **mark:**
  - "at least 550mm of flat area behind the props", with batteries in front of the mid-point ([20560/257](https://foil.zone/t/20560/257)). This is opinion plus his own testing.
  - Later, on a single motor, he put the prop 160 mm from the tail, angled 5° down ([20560/311](https://foil.zone/t/20560/311)).
- **Foiled1 (tested):** on a 42" board, if anything the motors were "better a little further back" ([20560/149](https://foil.zone/t/20560/149)).
- **ang:** masts at 60 % from the nose on a 46" board ([20560/147](https://foil.zone/t/20560/147)).
- **Airtimeasto:** planned the prop 31 cm from the rear on a 145 cm hull ([20560/188](https://foil.zone/t/20560/188)).
- **jenz (tested):** a friend moved the pod about 10 cm aft and the torque effect got stronger ([20560/70](https://foil.zone/t/20560/70)).
- **Etienne (opinion):** pods at the transom are possible, but "You will need weight forward to counteract the nose up effect" ([20275/92](https://foil.zone/t/20275/92)).
- **What fore–aft doesn't seem to fix:** Airtimeasto's nose lift and ventilation with the pod front 660 mm from the tail was blamed by Strongarm on a "big step at the back" ([20560/171](https://foil.zone/t/20560/171), [/173](https://foil.zone/t/20560/173)).
- **[analysis] Implications for V2:**
  - 340 mm on a 1300 mm hull sits in the middle of the twin data (280–340 mm on 1050–1400 mm hulls).
  - Forward positions make the hull bottom act as an anti-ventilation plate and let the masts sit nearer the pivot, so it turns more easily.
  - Aft positions track straighter.
  - Thrust is horizontal, so fore–aft position isn't what causes nose lift; the vertical thrust offset is (see §2).

## 2. Pod and prop depth

- **Measured depths (prop or pod centre below the hull bottom):**
  - Etienne: started on "20cm Pods" ([20275/1](https://foil.zone/t/20275/1)), then 25 cm ([20560/98](https://foil.zone/t/20560/98)), then 230 mm ([20560/105](https://foil.zone/t/20560/105)).
  - KONUTZ: 20 cm from base plate to pod centre ([20560/36](https://foil.zone/t/20560/36)).
  - Jan12: 25 cm ([20560/163](https://foil.zone/t/20560/163)), later "19cm for me + motor" ([20560/334](https://foil.zone/t/20560/334)).
  - Etienne's dinghy: "Propellers center distance to waterline 17cm" ([20275/63](https://foil.zone/t/20275/63)).
  - nekitesurfing: masts went from 17" to 20" ([20560/211](https://foil.zone/t/20560/211)). These are long masts on a soft-top surfboard, an outlier.
- **Deeper is better in chop (tested):**
  - Etienne's opening post: "Deep pods like 20cm are good" ([20560/1](https://foil.zone/t/20560/1)). Gong masts that were deeper and heavier than his printed parts "keeps a bit better the trust when the boogie bounces" ([20275/49](https://foil.zone/t/20275/49)).
  - Etienne lengthened to 23 cm to stop cavitation in chop, "But it creates a lot of nose up" ([20560/152](https://foil.zone/t/20560/152)). At 230 mm he needed "a long tow bar because of too much nose up" ([20560/105](https://foil.zone/t/20560/105)).
  - Longer masts plus a short bar: "flyes above the water and looses trust" ([20560/94](https://foil.zone/t/20560/94)).
- **Strongarm (opinion, from photos):** "looks like the prop is too low, which causes the nose to lift". He also says the transom needs a sharp edge, or the tail is sucked down "like the back of a spoon" in a stream ([27018/3](https://foil.zone/t/27018/3)). That build was a 65161 on an aluminium foil mast. See also [19952/13](https://foil.zone/t/19952/13).
- **mark (opinion):** "if you shorten the masts you'll get less nose lift" ([20560/257](https://foil.zone/t/20560/257)).
- **ecpow:** is shortening his pods because they "cause to much jumping and planeing on the motors" ([20560/333](https://foil.zone/t/20560/333)).
- **Thrust angle (tested):**
  - Foilguy (opinion, outboard analogy): tilted up, the bow rides high; neutral, it rides flat; "down", the bow rides low. Thrust "pointed down" forces the rear up. He warns it makes a hull that already "flies" worse ([20560/238](https://foil.zone/t/20560/238), [/241](https://foil.zone/t/20560/241)).
  - Jan12 first shimmed the wrong way (pod nose down, props higher) and "did not feel any better at all" ([20560/237](https://foil.zone/t/20560/237), [/240](https://foil.zone/t/20560/240)). Later, at 2°, he was "not sure I notice any difference" ([20560/299](https://foil.zone/t/20560/299)).
  - mark: "tilt or shim the masts/motors aiming slightly downward" ([20560/257](https://foil.zone/t/20560/257)).
  - Foiled1: his motors were "pointing up too much" because the boogie planes less flat than he expected. Shimming them "5 degrees negative" cured "chine walking" at about 20 km/h ([19048/252](https://foil.zone/t/19048/252)). His sign convention isn't stated, so this may be the opposite direction to the others.
  - nekitesurfing runs 2° down ([20560/335](https://foil.zone/t/20560/335)).
  - rttn: shims under the motors are "ineffective since they are centered" ([26669/6](https://foil.zone/t/26669/6)).
- **[analysis]** The nose-up couple is roughly rope tension × the vertical gap between the thrust line and the tow point.
  - Example: 30 kgf (Strongarm's take-off pull, [26774/15](https://foil.zone/t/26774/15)) × 0.2 m ≈ 60 N·m. That equals about 25 kg shifted 0.24 m forward.
  - This explains why deep props, a low (or submerged) tow point and a forward battery always appear together.
  - V2's current 75 mm shaft depth leaves essentially no tip clearance, and the props would draw air from the transom and the surface.

## 3. Prop centre-to-centre spacing (differential thrust)

- **Strongarm:**
  - "I would bring the props as close together as possible on the center line" and add corner trim tabs ([26669/2](https://foil.zone/t/26669/2)). This was advice to laser3322, whose port side lifted at 310 mm c-c with 140 mm props ([26669/1](https://foil.zone/t/26669/1), [/5](https://foil.zone/t/26669/5)).
  - Safety: if the props sit outside the hull, "you could easily get a prop strike to the leg". "The only benefit of having them so wide is that it looks cool, and you get more turning authority. But you don't need to turn on a dime otherwise you will catch the rope!" ([19048/111](https://foil.zone/t/19048/111)).
- **Jesserosco (tested):**
  - "farther apart made my boards unstable… all the way to the edge and it was real squirrelly" ([19048/113](https://foil.zone/t/19048/113)).
  - He now runs "About 7 1/2" from center to center" (190 mm): "much more stable" ([19048/227](https://foil.zone/t/19048/227), [/246](https://foil.zone/t/19048/246)).
- **Etienne (tested):**
  - 268 mm c-c (156 mm props) on a 20" board flipped ([20560/3](https://foil.zone/t/20560/3), [/22](https://foil.zone/t/20560/22)).
  - Narrowing to 195 mm made no difference to the flipping and made the turning circle larger ([20560/27](https://foil.zone/t/20560/27)). The flips were cured by a longer tow bar ([20560/29](https://foil.zone/t/20560/29)).
  - On his 1270 × 760 dinghy he runs 210 mm c-c and it "turns on a dime" with about a 5–7 m radius on one motor ([20275/63](https://foil.zone/t/20275/63), [/69](https://foil.zone/t/20275/69)).
- **mark (tested):** "keeping the motors closer together really helps with a controllable turn arc". Going wider made no difference to his problem of one prop ventilating at about 18 km/h while the other "wins" and rolls the boogie ([20560/253](https://foil.zone/t/20560/253)).
- **Other measured spacings:**
  - Jan12: about 18 cm ([20560/339](https://foil.zone/t/20560/339)).
  - rttn: 29 cm ([20560/23](https://foil.zone/t/20560/23)).
  - nekitesurfing tuned his spacing by printing baseplates at different angles; it "played quite a big part in turning angle" ([20560/338](https://foil.zone/t/20560/338)).
- **Rotation direction:**
  - Outward at the top (Jezza [26669/3](https://foil.zone/t/26669/3); Etienne [20560/270](https://foil.zone/t/20560/270)). Etienne switched to outward and it became "a lot more fun" ([20275/41](https://foil.zone/t/20275/41)).
  - Airtimeasto: "big difference in stability" ([20560/275](https://foil.zone/t/20560/275)).
  - mark: no difference once cavitation was solved ([20560/294](https://foil.zone/t/20560/294)).
- **Etienne (speculation):** twins ventilate more than singles "because of the proximity of both propeller"; a separation wall is untested ([20560/302](https://foil.zone/t/20560/302)).
- **[analysis]**
  - Yaw authority scales with spacing: 220 mm gives about 65 % of 340 mm's, which is still plenty on the evidence above.
  - At 10° of heel the high-side prop rises 30 mm at 340 c-c but only 19 mm at 220 c-c. Narrow props keep their depth in turns and when a rider pulls wide.

## 4. Related decisions

### Tow point

- **Strongarm:** "Tow point as low as possible, at the water line. Distance behind motor isn't that critical" ([20560/81](https://foil.zone/t/20560/81)).
  - He tried a submerged skeg tow point 100 mm under the water: "I didn't notice any real handling performance increase", only spray ([20560/87](https://foil.zone/t/20560/87)).
  - On his early no-steering boogie the tow point was about 10 cm from the back of the board ([20560/10](https://foil.zone/t/20560/10)).
- **Raising the tow point:** Etienne raised his and it "became a crazy horse" ([20275/18](https://foil.zone/t/20275/18)).
- **Submerged eye:** Etienne and rttn use an M8 eye 7–10 cm under water at the end of the aft bar ([26669/4](https://foil.zone/t/26669/4), [/7](https://foil.zone/t/26669/7)). Etienne needed it under the waterline because his battery sits further aft ([20560/302](https://foil.zone/t/20560/302)).
- **Bar length:** a longer tow bar cured flipping and nose-up: "changes everything… No flipping at all" ([20560/29](https://foil.zone/t/20560/29); also [/94](https://foil.zone/t/20560/94), [20275/41](https://foil.zone/t/20275/41)). rttn keeps his tow point "quite far from the stern" ([20275/30](https://foil.zone/t/20275/30)).
  - Measured: Etienne had 520 mm from the prop back to the tow point ([20560/27](https://foil.zone/t/20560/27)). Larsb planned a 60 cm extension ([20560/33](https://foil.zone/t/20560/33)).
- **Strength:** Strongarm has seen 3 mm stainless rings bend and now uses 4 mm ([27041/4](https://foil.zone/t/27041/4)). Etienne spreads the load with an aluminium plate ([20275/13](https://foil.zone/t/20275/13)).

### CoG, battery and weight

- **Strongarm:** battery "as far forward… as possible with out having it nose dive at low speeds"; "Get the biggest board you can find"; add a foam bow ([20560/81](https://foil.zone/t/20560/81)). Lay the case flat to lower the CoG ([20275/56](https://foil.zone/t/20275/56)).
- **Too far forward:** jenz moved his battery 10 cm back to stop submarining ([17824/39](https://foil.zone/t/17824/39)).
- **Ballast:** mark found forward ballast "self defeating" because it adds hull drag ([20560/257](https://foil.zone/t/20560/257)).
- **Mass figures:**
  - Zerotow is 14 kg plus a 15 kg battery, 1.3 m long ([19679/13](https://foil.zone/t/19679/13)).
  - Etienne's craft and Zerotow are both about 27 kg ([20560/302](https://foil.zone/t/20560/302)); Etienne says 25–30 kg is "the good range" ([20560/1](https://foil.zone/t/20560/1)).
  - Jan12 at "slightly below 10kg" was too light ([20560/299](https://foil.zone/t/20560/299)); extra weight made it work "150% as well" ([20560/321](https://foil.zone/t/20560/321)).
  - Strongarm with dual batteries (+15 kg): "more planted and less jumpy", but it uses more energy and is harder to self-right ([20560/306](https://foil.zone/t/20560/306)).
  - rttn keeps his under 20 kg so a rider can carry it in alone ([20560/9](https://foil.zone/t/20560/9)).

### Trim tabs, flaps and transom

- **Strongarm:** trim tabs on the corners "to direct the flow down slightly" ([26669/2](https://foil.zone/t/26669/2)).
- **rttn:** tabs "eliminate stern lift when turning and ventilation" ([26669/6](https://foil.zone/t/26669/6)). His aluminium plate "completely eliminated the porpoising", at the cost of a slightly lower top speed of 27.6 km/h ([19088/118](https://foil.zone/t/19088/118)).
- **Chewie:** "night and day… very little ventilation" ([20560/353](https://foil.zone/t/20560/353)).
- **nekitesurfing:** 1 cm rim tabs ([20560/335](https://foil.zone/t/20560/335)).
- **Etienne:** Zerotow-style rubber flaps help push the nose down on take-off and keep it level after jumps ([20560/239](https://foil.zone/t/20560/239), [/277](https://foil.zone/t/20560/277), [/279](https://foil.zone/t/20560/279)).
- **Against:** Jan12 found the flaps "added too much drag" and plans smaller ones ([20560/339](https://foil.zone/t/20560/339)).
- **Transom shape:** use a sharp edge with no step ([27018/3](https://foil.zone/t/27018/3), [20560/173](https://foil.zone/t/20560/173)).

### Hull shape and size, fins and rudders

- **Strongarm:** "a bit of a V at the front and a bit of a rocker, but the back should be flat… Being flat means it can slide and turn. A V would encourage grip and then rolling/capsizing" ([20560/116](https://foil.zone/t/20560/116)). There is "nothing to gain by making it bigger" ([22617/8](https://foil.zone/t/22617/8)). The Zerotow V3 hull and rocker were changed "to reduce nose-diving" ([25396/2](https://foil.zone/t/25396/2)).
- **Jan12:** "plain and ugly boxy"; a "1250x600x120 XPS block… would work perfectly fine"; tapering the tail only costs stability ([20560/389](https://foil.zone/t/20560/389)). His V2 hull is 1440 × 550 × 200 and he'd downsize it to about 1350 × 480 × 200 ([27041/7](https://foil.zone/t/27041/7)).
- **Tail outline:** square tail with parallel rails ([20560/180](https://foil.zone/t/20560/180)); wide tail ([20560/46](https://foil.zone/t/20560/46)).
- **Bow foam:** a foam or noodle bow fixes nose-diving on starts ([19048/250](https://foil.zone/t/19048/250), [19048/107](https://foil.zone/t/19048/107)).
- **Fins with differential steering:** seagull_nz removed his because they "increased the radius of the turning circle by a large amount" ([20560/344](https://foil.zone/t/20560/344)). Etienne's fins made no difference ([20560/27](https://foil.zone/t/20560/27)). Strongarm used a half noodle for tracking instead of fins ([20560/5](https://foil.zone/t/20560/5)).
- **Rudders (Strongarm):** turning circle "100m+" with the rudder on the pod, "50m+" with one at the back ([18950/16](https://foil.zone/t/18950/16)). A rudder only works in the prop wash ([24017/8](https://foil.zone/t/24017/8)). This supports differential thrust.

### Props, ventilation and power

- **Air down cable holes:**
  - Air sucked down the cable tube vented the props; "If you need a hole in the board, do it behind the props" ([20560/226](https://foil.zone/t/20560/226)).
  - Sealing it raised Jan12's ventilation onset from 20 to 25 km/h ([20560/254](https://foil.zone/t/20560/254), [/299](https://foil.zone/t/20560/299)).
  - Strongarm saw the same "Venturi effect" bubble trail ([20560/258](https://foil.zone/t/20560/258)).
  - rttn: trim off any mast stub that sticks up ([26669/6](https://foil.zone/t/26669/6)).
- **Prop type:**
  - Thin FD-clone or folding aluminium props ventilate far less than thick printed props ([20560/271](https://foil.zone/t/20560/271), [/281](https://foil.zone/t/20560/281)).
  - The usual prop is a 156 mm 2-blade ([20560/152](https://foil.zone/t/20560/152)).
- **Power (measured):**
  - Twin 6384: 22 km/h at about 2950 W, cruise 14 km/h at about 1000 W ([20560/375](https://foil.zone/t/20560/375), CAD on Printables).
  - 800 W per motor at take-off and 500 W at cruise ([20560/382](https://foil.zone/t/20560/382)).
  - Strongarm's static pull: about 60 kgf at 6 kW, and he gets up at about 30 kgf ([26774/15](https://foil.zone/t/26774/15)).
- **Driving:** throttle off in turns, or it flips ([20275/33](https://foil.zone/t/20275/33), [19048/142](https://foil.zone/t/19048/142)).

## Disagreements and uncertainties

- **Fore–aft position:** opinion is split between aft (Strongarm 50 mm on a single motor; mark 160 mm on a single motor; nekitesurfing 280 mm with tabs; Foiled1) and mid or forward (Jesserosco 1/3–1/2 from the back; kkolli at the centre; mark ≥550 mm of flat behind the props). Board length, tabs and tow-bar length confound every comparison.
- **Spacing:** almost everyone says narrower is better. Etienne's 268→195 mm test on a narrow 4'6" board didn't stop the flips, and the tow bar was the real fix. His idea that close props ventilate each other is untested.
- **Depth:** chop grip (deeper) trades directly against nose lift (shallower). Nobody has published a controlled A/B test.
- **Submerged tow point:** Strongarm saw no gain at −100 mm; Etienne and rttn use −70 to −100 mm to fix nose-up.
- **Hull bottom:** Strongarm's own advice differs. One post says use a shallow V for tracking ([20560/81](https://foil.zone/t/20560/81)); another says keep the back flat to slide and turn ([20560/116](https://foil.zone/t/20560/116)). OKP's non-flat hull has "less oscillations… more grip" ([17205/121](https://foil.zone/t/17205/121)).
- **Rotation direction, shims and tabs:** each has supporters and one or two "no difference" or "too much drag" reports. The direction of the shim tilt is itself easy to get backwards (Jan12 did; Foiled1's "negative" is ambiguous).
- **Props:** FD-clone props ventilate less, but one builder says they are "less fast" and use more battery ([20560/281](https://foil.zone/t/20560/281)), while another says run time improved ([20560/271](https://foil.zone/t/20560/271)).
- **Weight:** heavier is more planted but uses more energy and is harder to self-right. The usable window appears to be about 20–30 kg.

## Open questions to test on the water

1. Depth sweep at 150, 180 and 220 mm. Measure the speed at which ventilation starts in chop, and nose attitude on loaded take-off.
2. Spacing at 200, 220 and 250 mm. Measure the unloaded return turning radius, and whether it heels or flips when the rider is wide.
3. Tow-bar length of 0, 150 and 300 mm behind the transom, each at the waterline and at −70 mm. Watch for flipping and nose-up.
4. Thrust tilt of 0°, −2.5° and −5°, with and without 10 mm corner tabs.
5. Battery fore–aft position within the enclosure. Find the forward limit before it submarines at low speed.
6. Only if the props still ventilate after all of the above: try moving the props forward by 60–100 mm, or a small fence between them.

## Sources

Download notes:

- Topics 20560, 19679, 25396, 17824 and 19088 were already downloaded.
- 26669, 27018, 27041, 20275, 19048 and 22617 were fetched successfully using `/t/{id}.json` plus `posts.json`, not the `print=true` endpoint.
- Single posts were fetched for 26774/15, 24017/8, 22742/39 and 17205/107.
- 18950, 13006, 19952 and 17205 were not downloaded in full; only Strongarm's excerpts were used.
- 12927, 18632, 25807 and 17040 were not downloaded; their Strongarm excerpts held nothing relevant to pod geometry.

- [20560 Tow boogie general design](https://foil.zone/t/20560): #1, 3, 5, 9, 10, 20, 22, 23, 27, 28, 29, 33, 36, 46, 70, 81, 87, 94, 98, 105, 116, 147, 149, 152, 163, 171, 173, 180, 188, 211, 226, 237, 238, 239, 240, 241, 253, 254, 257, 258, 270, 271, 275, 277, 279, 281, 294, 299, 302, 306, 311, 321, 333, 334, 335, 338, 339, 344, 353, 375, 382, 389
- [20275 Etienne Dual Motor Tow Boogie](https://foil.zone/t/20275): #1, 13, 18, 30, 33, 41, 49, 56, 63, 69, 92
- [19048 JDubs Dual Motor Tow Boogie](https://foil.zone/t/19048): #101, 103, 107, 111, 113, 142, 227, 246, 250, 252
- [26669 Dual motor tow boogie](https://foil.zone/t/26669): #1–7
- [27018 Tow boogie power and stability](https://foil.zone/t/27018): #3
- [27041 Tow Boogie V2.0](https://foil.zone/t/27041): #4, 7
- [17824 Jenz's Tow Boogie build](https://foil.zone/t/17824): #28, 30, 38, 39
- [19679 Zero Tow?](https://foil.zone/t/19679/13): #13
- [25396 Zerotow V3 Changes](https://foil.zone/t/25396/2): #2
- [22617 XXL tow boogie](https://foil.zone/t/22617/8): #8
- [19088 Quick and Dirty Tow Boogie](https://foil.zone/t/19088/118): #118
- Strongarm elsewhere: [13006/89](https://foil.zone/t/13006/89), [17205/107](https://foil.zone/t/17205/107), [17205/121](https://foil.zone/t/17205/121), [18950/16](https://foil.zone/t/18950/16), [19952/13](https://foil.zone/t/19952/13), [24017/8](https://foil.zone/t/24017/8), [26774/15](https://foil.zone/t/26774/15)

## Steering options: single pivoting pod vs twin differential vs rudder (researched 2026-11-21)

### Turning circle by method (Strongarm, Zerotow founder)

- Rudder on the pod: **100 m+**.
- Rudder at the back: **50 m+**. It would also "get broken too easily".
- Pivoting the whole motor: **about 10 m**.

"The only good solutions were to pivot the whole motor or do dual motors" ([18950/16](https://foil.zone/t/18950/16)). A rudder needs to be "impractically large" ([18950/11](https://foil.zone/t/18950/11)).

### How Zerotow drives the pivot

- **V1 and V2:** an external 24 V linear actuator with a magnetic encoder, sealed under a PVC shell that is kept at positive air pressure.
  - The actuator is only splash-proof. "IP67" actuators "are definitely not for salt water submersion" ([25396/17](https://foil.zone/t/25396/17)).
  - Known failure: the encoder magnet comes loose or a solder joint cracks, and the steering then drifts to the end stop ([iFixit](https://www.ifixit.com/Guide/Zerotow+V1+and+V2+Boogie+Actuator+Troubleshooting+and+Repair+Guide/226114)).
- **V3:** the steering moved inside the sealed control case.
  - Drive: a 24 V DC motor with a 50:1 gearbox and encoder, then two more gear stages. That is about **2000:1 overall** (8000 rpm down to about 4 rpm), and it can't be back-driven ([25396/11](https://foil.zone/t/25396/11), [/13](https://foil.zone/t/25396/13), [/15](https://foil.zone/t/25396/15)).
  - It has **about 10° more throw each way**, giving tighter turns at low speed ([25396/2](https://foil.zone/t/25396/2)).

### Other builders

- **Bzhwindtalker:** "Already broke two '380kg' servos on my boat despite extra 1/2 reduction by gears" ([25396/10](https://foil.zone/t/25396/10)). That build was a servo-steered SIB outboard with ±50–55° of throw and 3D-printed gears. Don't tow from the pivoting unit ([22617/66](https://foil.zone/t/22617/66), [/82](https://foil.zone/t/22617/82)).
- **Etiennebzh (Zerotow hull, single 70165):** used a 70 kg servo and a Nelo surfski carbon rudder behind the prop.
  - The prop had to move 7 cm forward, and the oversized rudder had to be cut down.
  - It needs about **10° of constant steering trim**, plus 2 kg of ballast to cancel the roll from the single prop's torque. An angled pod would have fixed this ([26351/1](https://foil.zone/t/26351/1)).
- **BREmote V2** supports both servo steering and differential steering ([26351/16](https://foil.zone/t/26351/16)).

### If V2 goes single-pivot

- **Pivot shaft:** a hollow tube running in a glassed-in trunk through both 12 mm plywood plates, with two acetal or UHMW bushings about 200 mm apart. Run the cables through the shaft with a service loop.
- **Cap the trunk airtight.** An open tube lets air down to the prop and makes it ventilate.
- **Drive:** a gearmotor that can't be back-driven (worm gear or multi-stage).
  - Design for at least 50 Nm at the shaft, plus shock loads.
  - Add an absolute position sensor on the shaft, hard mechanical end stops, and a failsafe that centres the pod.
  - Keep the drive inside the sealed box, and power it from a DC/DC converter.
  - Avoid RC servos.
- **Throw:** ±35–45°.
- **Tow loads:** the tow point stays on the hull and never loads the pivot.
- **Torque roll:** expect roll from the single prop. Plan a pod cant of about 2° or a steering trim to cancel it.

### Rudder evidence (researched 2026-11-21)

See `tow-boogie-v2-rudder-steering.md` for the full concept.

**The successful case**
- **Etiennebzh:** a single motor with a surfski rudder **directly behind the prop**, driven by a 70 kg servo through push-rods, works over 4 h sessions.
- The rudder had to be cut down, and it needs about 10° of trim ([26351/1](https://foil.zone/t/26351/1)).

**Failures and why**
- **Strongarm:** the rudder was only about 40 cm² and sat outside the prop wash.
- **Toto44:** the rudder was badly placed: "right behind the prop should work fine" ([11059/159](https://foil.zone/t/11059/159)).
- **Grbndd:** the servo horn carried the rudder directly, which was "too flimsy" ([25468/36](https://foil.zone/t/25468/36)).
- **freefoil:** the rudder caused cavitation and didn't centre reliably ([19048/30](https://foil.zone/t/19048/30)).
- **mark:** turning circle of 25–50 m. He is moving to a manual twin-rope rudder ([24017/37](https://foil.zone/t/24017/37)).

**Single-prop torque fixes**
- Offset the battery to the prop's rotation side (CCW prop → left).
- Shorter mast.
- Side fins.
- Adjustable trim fin ([24446](https://foil.zone/t/24446/5)).

**Design rules**
- Place the rudder in the slipstream, 40–60 mm behind the prop.
- Make it about 150–240 cm², starting oversized and cutting it down.
- Use a slightly underbalanced stock at 18–20 % of chord, so the rudder self-centres.
- Carry the stock in its own bushings, linked by push-rod to a servo with a servo saver.
- Fit a shear-bolt kick-up.
