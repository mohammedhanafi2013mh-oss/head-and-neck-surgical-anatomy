// Case of the day: short clinical stories, played on the 3D model.
//
// Everyone gets the same case on the same date (START below), and each one
// comes round again after the last. A case is a scene, then steps:
//   { ask, options: [{ t, why, ok? }] }        choose; "why" says what happens next
//   { ask, find: id, also?: [ids], view, hide?: [ids], hint, why } tap a structure of the region;
//     view: [theta, phi, radius?], where to see it from, closer in when small; hide: what lies in front of it
// and "after": how it ended, the point to remember, and the references (ids of
// the region's own list, or a full citation).
// "hook" is the line on the home screen and in the reminder: it must not give
// the answer away. The people are invented. Check a case with a specialist
// before adding review: { by, date }.
(function () {
  const A = (window.ANATOMY = window.ANATOMY || {});

  A.casesStart = "2026-12-31"; // the day of the first case

  A.cases = [
    {
      id: "frozen-face",
      region: "infratemporal",
      title: "The injection that froze a face",
      hook: "She came to have a tooth numbed. Ten minutes later, half her face had dropped.",
      scene: [
        "Sara is 28 and hates the dentist. She has just had an injection to numb a lower molar.",
        "Ten minutes later she looks in the mirror and screams. The right side of her face has dropped, forehead included. Her right eye won't close. And the tooth still hurts."
      ],
      steps: [
        {
          ask: "Everyone in the room is thinking the same frightening word. What has happened?",
          options: [
            { t: "The anaesthetic has reached her facial nerve", ok: true, why: "The whole side is weak, forehead included, within minutes of an injection on that side. And the tooth isn't numb, so the anaesthetic went somewhere else." },
            { t: "A stroke", why: "Good to think of it. But a stroke usually spares the forehead, because its muscles are controlled from both sides of the brain. Hers is weak too, and nothing else is wrong." },
            { t: "Bell's palsy", why: "It looks the same, but it comes on over hours to days, not minutes after a needle on the same side." },
            { t: "An allergic reaction", why: "Allergy brings a rash, swelling, wheeze or collapse. It doesn't switch off one nerve." }
          ]
        },
        {
          ask: "The needle never touched bone, and went too far back. Tap the structure it ended up in.",
          find: "parotid",
          view: [1.9, 1.6],
          hint: "A gland that wraps round the back of the jaw, with the facial nerve running through it.",
          why: "The parotid wraps round the back edge of the mandible. Anaesthetic left here soaks the facial nerve inside the gland, and misses the inferior alveolar nerve completely."
        },
        {
          ask: "Sara is crying. \"Will it stay like this?\" What do you do?",
          options: [
            { t: "Reassure her, protect the eye, and wait for it to wear off", ok: true, why: "It should lift as the anaesthetic wears off, in a few hours. Until then she can't blink, so the eye needs lubricant and a cover." },
            { t: "Start steroids and an antiviral", why: "Steroids are for Bell's palsy. This nerve isn't inflamed: it is numb." },
            { t: "Give the same injection again at once", why: "The tooth can wait. Look after the eye, explain what happened, then plan the next block with care." },
            { t: "Let her drive home: it will pass", why: "It will, but with an eye that can't close she could scratch the cornea, and she shouldn't drive like this." }
          ]
        }
      ],
      after: {
        end: "By evening Sara could wink again. She sent the dentist a photo of it.",
        pearl: "In an inferior alveolar nerve block, feel bone before you inject. No bone means the needle is too far back, and heading for the parotid.",
        more: "If the weakness is still there once the anaesthetic should have gone, it needs a proper look for another cause.",
        see: "ian",
        refs: ["malamed", "gray"]
      }
    },
    {
      id: "lost-octave",
      region: "thyroid",
      title: "The soprano's missing notes",
      hook: "Her vocal cords move perfectly. So why have her top notes gone?",
      scene: [
        "Elena sings soprano. Six weeks ago half of her thyroid was removed. The scar is beautiful.",
        "She talks normally, though her voice tires by evening. But when she reaches for a high note, nothing is there. You look with a scope: both vocal cords open and close."
      ],
      steps: [
        {
          ask: "The cords move, yet the voice is broken. Which nerve do you suspect?",
          options: [
            { t: "External branch of the superior laryngeal nerve", ok: true, why: "It drives one small muscle, cricothyroid, which stretches the cord for high notes. Lose it and the cords still open and close, so a quick look with the scope can miss it." },
            { t: "Recurrent laryngeal nerve", why: "The usual suspect, but it moves the cord. If it were cut, that cord would sit still, and she would be hoarse and breathy." },
            { t: "Internal branch of the superior laryngeal nerve", why: "That one is for feeling. Losing it makes people cough and choke on drinks." },
            { t: "Hypoglossal nerve", why: "It moves the tongue, and it runs well above the thyroid." }
          ]
        },
        {
          ask: "Tap the muscle that is no longer stretching her vocal cord.",
          find: "cricothyroid",
          view: [0.45, 1.65, 18],
          hide: ["sternohyoid", "sternothyroid", "thyrohyoid", "omohyoid", "thyroid", "superior_thyroid_artery", "superior_thyroid_vein"],
          hint: "A small fan at the front of the larynx, between the cricoid and thyroid cartilages.",
          why: "Cricothyroid tilts the cricoid and thyroid cartilages together at the front. That lengthens and tightens the vocal cord, like tuning a guitar string."
        },
        {
          ask: "The nerve runs beside the vessels at the top of the thyroid. How could the surgeon have protected it?",
          options: [
            { t: "Tie the vessels one by one, low on the gland", ok: true, why: "Low on the capsule, branch by branch, you are usually below the nerve. Opening the space next to cricothyroid first gives you a chance to see it." },
            { t: "Tie all the vessels together, high up", why: "Quick and tidy, and the classic way to catch the nerve in the tie." },
            { t: "Leave the top of the thyroid until last, and pull it down hard", why: "Pulling stretches the nerve and tears the vessels. Neither is kind to a singer." },
            { t: "Use diathermy generously, so nothing bleeds", why: "Heat spreads. A nerve this thin can be damaged without ever being touched." }
          ]
        }
      ],
      after: {
        end: "Elena started voice therapy. She moved to jazz while she recovered, and says she may stay.",
        pearl: "Moving cords do not mean safe nerves. Ask about pitch, shouting and tired voice after every thyroid operation, and ask what the voice is for before it.",
        see: "ebsln",
        refs: ["cernea", "randolph"]
      }
    },
    {
      id: "two-am",
      region: "thyroid",
      title: "2 a.m., four hours after surgery",
      hook: "His neck is tight and each breath whistles. The theatre is ten minutes away.",
      scene: [
        "It is 2 a.m. Mr Haddad had his whole thyroid removed late last evening. The nurse calls: \"He doesn't look right.\"",
        "He is bolt upright and sweating. His neck is swollen and hard under the dressing. Every breath in makes a whistle."
      ],
      steps: [
        {
          ask: "You have already called for help, sat him up and given oxygen. What next?",
          options: [
            { t: "Open the wound here, at the bedside, now", ok: true, why: "Blood is trapped in a tight space and his airway is closing. Letting the clot out comes first. Theatre comes after." },
            { t: "Send him for an urgent CT scan", why: "You already know what it is. He would be lying flat, in a scanner, when his airway shuts." },
            { t: "Put a breathing tube in before touching the wound", why: "The clot makes the throat swell, so the tube is far harder to pass now. In this emergency, open first, then intubate if he still needs it." },
            { t: "Give steroids and look again in 20 minutes", why: "Steroids don't work at once, and they don't remove a clot. He may not have 20 minutes." }
          ]
        },
        {
          ask: "Skin stitches cut, wound open. A little blood runs out, but the neck is still tight. The main clot is deeper. Tap a muscle you must part to reach it.",
          find: "sternohyoid",
          also: ["sternothyroid"],
          view: [0.3, 1.5],
          hint: "Flat strap muscles, running down the front of the neck on each side of the midline.",
          why: "The clot is usually under the strap muscles, which were stitched together at the end of the operation. Opening the skin alone is not enough: part both layers in the midline."
        },
        {
          ask: "A dark clot slides out and he takes a huge breath. In theatre, a vessel at the top of the gland's bed is bleeding: its tie has slipped. Which one?",
          options: [
            { t: "Superior thyroid artery", ok: true, why: "It comes down to the upper pole. When its tie slips, the cut end springs back up behind the strap muscles and keeps bleeding." },
            { t: "Inferior thyroid artery", why: "It comes in from the side, behind the middle of the gland, not at the top." },
            { t: "Middle thyroid vein", why: "A short vein from the side of the gland straight to the internal jugular. Not at the top." },
            { t: "Anterior jugular vein", why: "It lies in front of the strap muscles, so it bleeds under the skin rather than deep." }
          ]
        }
      ],
      after: {
        end: "Mr Haddad went home two days later. The ward now keeps an opening kit beside every thyroid patient's bed.",
        pearl: "SCOOP: Skin exposure, Cut sutures, Open skin, Open muscles, Pack wound. You don't need a theatre to start.",
        more: "The signs come before the oxygen level falls: a tight neck, restlessness, a change of voice, trouble swallowing. Noisy breathing is late.",
        see: "superior_thyroid_artery",
        refs: ["Iliff HA, El-Boghdadly K, Ahmad I, et al. Management of haematoma after thyroid surgery: systematic review and multidisciplinary consensus guidelines from the Difficult Airway Society, BAETS and ENT UK. Anaesthesia. 2022;77(1):82–95.", "randolph"]
      }
    },
    {
      id: "sideways-lump",
      region: "carotid",
      title: "The lump that only moves sideways",
      hook: "You can push it left and right, but never up or down. And it has a pulse.",
      scene: [
        "Rosa grew up in a village high in the Andes. For three years she has had a painless lump at the angle of her jaw.",
        "You feel it gently. It slides from side to side, but not up or down. Then you notice it: the lump is beating."
      ],
      steps: [
        {
          ask: "A colleague is already holding a biopsy needle. What do you want first?",
          options: [
            { t: "Put the needle down, and scan it", ok: true, why: "A beating lump on the carotid is a carotid body tumour until a scan says otherwise. It is packed with blood vessels. Ultrasound first, then CT or MR angiography." },
            { t: "A core biopsy, to be sure", why: "It could bleed heavily, right on top of the carotid artery. Here the scan makes the diagnosis, not the needle." },
            { t: "Take it out under local anaesthetic", why: "A \"simple lump\" stuck to the carotid is how a small operation turns into a disaster." },
            { t: "Two weeks of antibiotics", why: "Three years, no pain, no fever, and a pulse. This is not an infected node." }
          ]
        },
        {
          ask: "The scan shows a bright mass in the fork of the carotid, pushing two arteries apart like the arms of a harp. Tap either of them.",
          find: "ica",
          also: ["eca"],
          view: [1.9, 1.5],
          hide: ["scm"],
          hint: "Follow the common carotid up to where it splits. Both arteries above the split are right.",
          why: "The tumour grows in the fork and spreads the internal and external carotids apart: the lyre sign. It is held to the arteries, so it moves across them but not along them."
        },
        {
          ask: "The tumour comes out. Next morning Rosa puts out her tongue, and it points to the operated side. Which nerve is weak?",
          options: [
            { t: "Hypoglossal nerve (XII)", ok: true, why: "It crosses both carotids just above the fork. The healthy side pushes the tongue over, so it points to the weak side." },
            { t: "Vagus nerve (X)", why: "Also at risk here, but she would be hoarse. The tongue would be straight." },
            { t: "Lingual nerve", why: "It carries feeling and taste. A numb tongue still comes out straight." },
            { t: "Glossopharyngeal nerve (IX)", why: "It would trouble her swallowing, not the direction of her tongue." }
          ]
        }
      ],
      after: {
        end: "Rosa's tongue recovered in two months. Her brother came to be checked, and he had one too.",
        pearl: "Side to side but not up and down, with a pulse: think carotid body tumour, and never needle it before a scan.",
        more: "These tumours are commoner in people who live at high altitude. They can run in families and appear on both sides, so ask about relatives and scan the other side.",
        see: "carotid_body",
        refs: ["shamblin", "shah"]
      }
    },
    {
      id: "milk-drain",
      region: "lateral_neck",
      title: "The drain that turned to milk",
      hook: "For two days the drain ran clear. Then he had breakfast.",
      scene: [
        "Yusuf had the lymph nodes removed from the left side of his neck two days ago. All is going well.",
        "This morning he had his first real breakfast: eggs, cheese, buttered toast. Two hours later the nurse holds up his drain. It is full of what looks like milk."
      ],
      steps: [
        {
          ask: "What is in the drain?",
          options: [
            { t: "Chyle: fat from his breakfast, on its way to his blood", ok: true, why: "Fat from the gut travels in the lymph as chyle. Before he ate there was no fat, so the leak looked clear. A high triglyceride level in the fluid proves it." },
            { t: "Pus", why: "Too early, and he is well: no fever, no redness. Pus doesn't wait for breakfast." },
            { t: "Saliva", why: "Saliva is thin and clear, and leaks when the mouth or throat has been opened. It hasn't here." },
            { t: "Milk he swallowed the wrong way", why: "That would need a hole in the gullet, and he would be very unwell." }
          ]
        },
        {
          ask: "Something was opened low in the left side of the neck. Tap it.",
          find: "thoracic_duct",
          view: [0.5, 1.35, 26],
          hide: ["clavicle", "sternum", "first_rib", "scm", "strap", "omohyoid", "ijv", "ajv", "ejv", "cca", "subclavian_vein", "nodes_iv", "nodes_vb", "nodes_vi", "thyroid", "trapezius"],
          hint: "It climbs from the chest on the left, arches over, and empties where the internal jugular and subclavian veins meet.",
          why: "The thoracic duct carries most of the body's lymph. It is thin-walled, easy to miss, and lies just where level IV is cleared."
        },
        {
          ask: "He feels fine and the leak is small. What do you try first?",
          options: [
            { t: "Take ordinary fat out of his diet, press on the area, and measure the drain", ok: true, why: "Less fat means less chyle, so the hole can seal. Medium-chain fats are allowed: they go straight to the liver and skip the duct. Most leaks settle this way." },
            { t: "Take him back to theatre today", why: "Sometimes needed, when the leak is large or won't slow down. Not the first step for a small one." },
            { t: "Take the drain out, so it stops leaking", why: "The chyle would still leak, but now under the skin flaps, where it does harm." },
            { t: "A high-fat diet, to thicken it", why: "That feeds the leak. He loses fluid, protein and white cells with every bottle." }
          ]
        }
      ],
      after: {
        end: "Five days of dry toast later, the drain was clear. Yusuf still blames the cheese.",
        pearl: "Clear before food, milky after it: chyle. Before you close a left neck, ask for a Valsalva and look at the bottom of level IV.",
        see: "thoracic_duct",
        refs: ["shah", "scottbrown"]
      }
    },
    {
      id: "everyone-looking",
      region: "larynx",
      title: "Everyone is looking at you",
      hook: "Three tries, no tube, no air. The oxygen reads 71 and it's falling.",
      scene: [
        "It should have been a simple operation. But the tube won't go in: three tries. The mask won't push any air in. Nor will the laryngeal mask.",
        "The beeping drops lower and slower. Oxygen 71%. The room has gone quiet, and every face has turned to you."
      ],
      steps: [
        {
          ask: "Say it out loud. What happens now?",
          options: [
            { t: "\"Can't intubate, can't oxygenate. I'm going through the front of the neck.\"", ok: true, why: "Saying it aloud turns a frightened room into a team. Nothing else has worked, so waiting can only cost brain." },
            { t: "\"One more try with a different blade.\"", why: "Every try makes the throat bleed and swell, and uses oxygen he doesn't have. This is how these patients are lost." },
            { t: "\"Call the consultant at home.\"", why: "Someone else can call. By the time they arrive, it will be over." },
            { t: "\"Get the tracheostomy set.\"", why: "The right area but the wrong operation. A tracheostomy is deeper and slower. There is a quicker way in, higher up." }
          ]
        },
        {
          ask: "Tap the place where you will cut into the airway.",
          find: "cricothyroid_membrane",
          view: [0.2, 1.6, 7],
          hide: ["sternohyoid", "sternothyroid", "thyrohyoid", "omohyoid", "thyroid", "cricothyroid"],
          hint: "A soft dip in the midline, below the Adam's apple and above the next firm ring.",
          why: "The cricothyroid membrane is the shallowest way in: little lies in front of it but skin. In adults it is only about 1 cm high, so find it before you cut."
        },
        {
          ask: "His neck is thick. You can't feel a thing. What now?",
          options: [
            { t: "Make a long cut down the midline, then feel with your finger", ok: true, why: "A cut that runs up and down can't miss the midline, and can be made longer. Part the tissue with your fingers, feel the cartilage, then go through the membrane." },
            { t: "Guess the level, and cut across", why: "If you guess wrong, you must start again. A cut across also meets the veins that run down each side." },
            { t: "Push a fine needle in where it ought to be", why: "In a thick neck a blind needle often misses, and it kinks or blocks easily." },
            { t: "Go in just above the breastbone", why: "The windpipe is deep there, with big vessels in front of it." }
          ]
        }
      ],
      after: {
        end: "Scalpel, bougie, tube. The number climbed: 74, 80, 91. Someone finally breathed out. It was you.",
        pearl: "Scalpel, bougie, tube. Feel for the membrane on every patient before you start, while nobody is in a hurry.",
        more: "For adults. In small children the membrane is tiny, and other techniques are preferred. Follow your own hospital's airway plan.",
        see: "cricothyroid_membrane",
        refs: ["das2015", "Difficult Airway Society 2025 guidelines for management of unanticipated difficult tracheal intubation in adults. Br J Anaesth. 2026;136(1):283–307."]
      }
    },
    {
      id: "crying-cheek",
      region: "infratemporal",
      title: "The cheek that cries at dinner",
      hook: "Every business lunch, his cheek turns red and drips onto his collar.",
      scene: [
        "Marco had a benign lump removed from his parotid gland a year ago. It healed perfectly.",
        "But now, whenever he eats, the skin in front of his ear turns red and wet. A lemon is enough to start it. He has stopped going out to dinner."
      ],
      steps: [
        {
          ask: "What is running down Marco's cheek?",
          options: [
            { t: "Sweat, switched on by the nerve that used to make saliva", ok: true, why: "The cut nerve fibres grew back into the wrong place: the sweat glands of the skin. Now his brain says \"make saliva\", and his cheek sweats." },
            { t: "Saliva, leaking from the wound", why: "A saliva leak shows in the first days or weeks, through the scar. A year later, through healthy skin, is something else." },
            { t: "A food allergy", why: "On one cheek only, exactly over the operation, with any food? Allergy isn't that tidy." },
            { t: "The tumour, growing back", why: "That would be a lump. It doesn't come and go with lunch." }
          ]
        },
        {
          ask: "Tap the nerve that brings the parotid its \"make saliva\" signal.",
          find: "auriculotemporal",
          view: [1.6, 1.6, 22],
          hide: ["mandible", "parotid", "zygomatic", "temporalis", "masseter", "tmj_capsule", "retromandibular", "sta", "eca", "transverse_facial"],
          hint: "It passes behind the neck of the jaw, then climbs in front of the ear with the temporal vessels.",
          why: "The auriculotemporal nerve carries the signal from the otic ganglion to the gland. With the gland gone, its fibres went looking for a new job, and found sweat glands."
        },
        {
          ask: "Marco wants to eat in public again. What do you offer?",
          options: [
            { t: "Small botulinum toxin injections into the skin", ok: true, why: "It blocks the signal to the sweat glands. It works well for most people for many months, and can be repeated." },
            { t: "An operation to cut the facial nerve", why: "That would paralyse his face and leave the sweating. Wrong nerve." },
            { t: "Antihistamines", why: "There is no histamine in this story." },
            { t: "Nothing can be done", why: "It is harmless, but it was ruining his life, and it is very treatable." }
          ]
        }
      ],
      after: {
        end: "Two weeks after his injections, Marco sent a photo: a very large bowl of pasta, and a dry collar.",
        pearl: "This is Frey syndrome. Tell patients about it before parotid surgery. Paint the cheek with iodine, dust it with starch, offer a lemon: the sweat turns it blue-black.",
        more: "Thicker skin flaps, or a layer of tissue placed between the gland bed and the skin, make it less likely.",
        see: "auriculotemporal",
        refs: ["frey", "scottbrown"]
      }
    },
    {
      id: "marble-eye",
      region: "orbit",
      title: "The eye that turned to marble",
      hook: "The sinus operation went well. So why can't she see out of one eye?",
      scene: [
        "Mei is waking up after sinus surgery. \"I can't see,\" she says, and points to her left eye.",
        "It bulges forward, and the lids are purple. You press gently through the lid: it is as hard as a marble. The pupil hardly reacts to your torch."
      ],
      steps: [
        {
          ask: "Blood is filling the space behind her eye, and the pressure is choking the optic nerve. What first?",
          options: [
            { t: "Release the outer corner of her eyelids, now", ok: true, why: "Cutting the outer corner, and the ligament that holds the lower lid, lets the eye move forward and the pressure drop. It takes a minute, and it can save her sight." },
            { t: "Get a CT scan of the orbits", why: "The hard, bulging, blind eye has already told you. Her retina is dying while she waits for the lift." },
            { t: "Pack the nose tightly, to stop the bleeding", why: "If anything, do the opposite: take the packing out. More pressure is the last thing this eye needs." },
            { t: "Give medicine to lower the pressure, and wait an hour", why: "The medicines help, and can go in alongside. They must not delay the release." }
          ]
        },
        {
          ask: "Tap the vessel that was probably cut, in the roof of the ethmoid sinuses.",
          find: "ethmoidal_arteries",
          view: [0.6, 0.45, 15],
          hide: ["frontal", "levator", "superior_rectus", "superior_oblique", "lacrimal_gland", "lockwood", "ophthalmic_veins"],
          hint: "Two small branches that leave the ophthalmic artery and cross the inner wall of the orbit.",
          why: "The anterior ethmoidal artery crosses from the orbit into the roof of the ethmoid. In some people it hangs free below the skull base, right in the path of the instruments."
        },
        {
          ask: "The artery was cut in the nose. So why is she bleeding behind the eye?",
          options: [
            { t: "The cut end sprang back into the orbit", ok: true, why: "Arteries shrink back when cut. This one slides through its hole into the orbit and goes on bleeding there, in a closed box." },
            { t: "Blood ran up the tear duct", why: "The tear duct leads from the eye to the nose, and doesn't open behind the eye." },
            { t: "Blood ran through the optic canal", why: "The optic nerve fills it, and it opens towards the brain, not the nose." },
            { t: "She pressed on her eye as she woke", why: "That wouldn't fill the orbit with blood." }
          ]
        }
      ],
      after: {
        end: "The eye softened under your fingers. By evening Mei could count them.",
        pearl: "A hard, bulging eye with fading sight is treated by hand, not by scan. Keep both eyes uncovered in sinus surgery, and look at them often.",
        see: "ethmoidal_arteries",
        refs: ["scottbrown", "rontal"]
      }
    },
    {
      id: "heavy-arm",
      region: "lateral_neck",
      title: "The tiny scar and the heavy arm",
      hook: "They took one small lymph node. Now he can't paint a ceiling.",
      scene: [
        "Daniel paints houses. Three weeks ago a small lymph node was taken from the side of his neck. Ten minutes, two stitches, good news: nothing serious.",
        "Since then his right shoulder aches all night. He can lift his brush to the wall, but not to the ceiling."
      ],
      steps: [
        {
          ask: "One simple test will tell you what is wrong. What do you ask him to do?",
          options: [
            { t: "Shrug, then raise his arms out to the side", ok: true, why: "His right shoulder sits lower, shrugs weakly, and won't rise above the horizontal. The trapezius isn't working." },
            { t: "Put out his tongue", why: "That tests the hypoglossal nerve, which is high under the jaw, far from this scar." },
            { t: "Bend his elbow against your hand", why: "That tests the biceps and the brachial plexus. Strong, as it happens." },
            { t: "Puff out his cheeks", why: "That tests the facial nerve. His cheeks are fine. He looks puzzled." }
          ]
        },
        {
          ask: "Tap the nerve that was hurt.",
          find: "accessory",
          view: [2.0, 1.5],
          hide: ["scm", "platysma"],
          hint: "It leaves the back edge of sternocleidomastoid and crosses the side of the neck to trapezius.",
          why: "In the posterior triangle the accessory nerve runs just under the skin and fascia, among the lymph nodes. Here it is easy to injure, and easy to take for a small skin nerve."
        },
        {
          ask: "\"Give it a year,\" someone told him. What do you say?",
          options: [
            { t: "Send him now to a nerve surgeon, and start physiotherapy", ok: true, why: "If the nerve was cut, it won't heal by itself, and repair works best early. Physiotherapy keeps the shoulder from stiffening meanwhile." },
            { t: "Agree: nerves need time", why: "A bruised nerve does. A cut one only loses its chance, as the muscle wastes away." },
            { t: "Inject the shoulder joint with steroid", why: "The joint isn't the problem. The muscle that holds up the shoulder blade is." },
            { t: "Tell him to stop painting", why: "He asked for his arm back, not for a new career." }
          ]
        }
      ],
      after: {
        end: "The nerve had been cut. It was repaired the next week. By summer Daniel had done his first ceiling: yours.",
        pearl: "There is no \"minor\" node biopsy in the posterior triangle. Know where the accessory nerve is, stimulate before you cut, and check the shrug before and after.",
        see: "accessory",
        refs: ["nahum", "scottbrown"]
      }
    },
    {
      id: "wooden-mouth",
      region: "deep_neck",
      title: "The toothache that stole the air",
      hook: "A week of toothache. Now his tongue is being pushed out of his mouth.",
      scene: [
        "Piotr is a builder and doesn't do doctors. He has had pain in a back lower tooth for a week.",
        "Tonight he is leaning forward, drooling, and talking as if he has a hot potato in his mouth. His tongue is pushed up against his palate. Under his chin it feels like wood."
      ],
      steps: [
        {
          ask: "He has a fever and needs antibiotics and surgery. But what could kill him in the next hour?",
          options: [
            { t: "His airway closing", ok: true, why: "The swelling can't go down, because the jaw and the fascia hold it. So it pushes the tongue up and back, over his airway. This is Ludwig's angina." },
            { t: "Infection reaching the chest", why: "A real danger, over hours to days. The airway comes first." },
            { t: "Infection of the jaw bone", why: "That takes weeks. He doesn't have weeks." },
            { t: "Dehydration", why: "He is dry, and needs a drip. It isn't what will kill him tonight." }
          ]
        },
        {
          ask: "The roots of the back lower teeth end below one muscle, so their pus tracks into the neck. Tap that muscle.",
          find: "mylohyoid",
          view: [0.5, 2.35, 26],
          hide: ["s_submandibular", "s_submental", "route_odontogenic", "smg", "digastric"],
          hint: "The sling that makes the floor of the mouth, from the inside of the jaw to the hyoid.",
          why: "Mylohyoid is the floor between two spaces. Roots of the lower second and third molars reach below its line, so infection enters the submandibular space first, then spreads round its back edge under the tongue."
        },
        {
          ask: "He needs a safe airway. How do you go about it?",
          options: [
            { t: "Awake and sitting up, in theatre, ready to go through the neck", ok: true, why: "Awake, he keeps his own airway open while the tube goes in with a flexible scope, or a tracheostomy is done under local anaesthetic. The most senior people should be there." },
            { t: "Lay him flat and put him to sleep", why: "Flat and asleep, the tongue falls back, the muscles relax, and there may be no way to pass a tube or push in air." },
            { t: "Give a strong sedative first, to calm him", why: "He is restless because he is short of air. Sedation can take away the effort that is keeping him alive." },
            { t: "Leave him alone: he is talking", why: "He is talking tonight. These airways can close in a few hours." }
          ]
        }
      ],
      after: {
        end: "Two drains, one tooth fewer, five days in intensive care. Piotr now goes to the dentist twice a year.",
        pearl: "A hard floor of mouth, a raised tongue and drooling is an airway emergency, however well the patient is talking.",
        see: "s_submandibular",
        refs: ["vieira", "scottbrown"]
      }
    },
    {
      id: "lunch-lump",
      region: "submandibular",
      title: "The lump that comes to lunch",
      hook: "Five minutes into every meal, a golf ball grows under his jaw. By three o'clock it has gone.",
      scene: [
        "Every day, Femi's colleagues watch it happen. He takes a few bites, and a lump swells up under his jaw, tight and painful.",
        "An hour or two later it has gone. Lemon tart was the worst."
      ],
      steps: [
        {
          ask: "What comes and goes with lunch?",
          options: [
            { t: "A gland with its duct blocked by a stone", ok: true, why: "Food makes the gland pour out saliva. It can't get past the stone, so the gland swells. Between meals the saliva seeps out and it goes down." },
            { t: "Lymphoma", why: "Always worth a thought with a neck lump. But lymphoma doesn't know what time lunch is." },
            { t: "Mumps", why: "It usually swells the parotid, on both sides, for days, and with a fever." },
            { t: "A tooth abscess", why: "It would hurt all day, not only at meals." }
          ]
        },
        {
          ask: "Tap the duct where the stone is stuck.",
          find: "wharton",
          view: [-0.6, 1.6, 14],
          hide: ["hyoglossus", "sublingual", "mandible", "mylohyoid", "masseter", "medial_pterygoid", "digastric_ant", "platysma", "facial_vein", "facial_artery", "nerve_mylohyoid"],
          hint: "It leaves the deep part of the gland and runs forward under the tongue.",
          why: "The submandibular duct is long, and it runs uphill with thick saliva inside. That is why most salivary stones form here and not in the parotid."
        },
        {
          ask: "The stone sits far back, level with the last molar. You plan to take it out through the mouth. Which nerve worries you most?",
          options: [
            { t: "Lingual nerve", ok: true, why: "It passes under the duct at just this point, from the outer side to the inner. Cut it, and half the front of his tongue loses feeling and taste." },
            { t: "Marginal mandibular nerve", why: "That is the danger when you go in through the skin of the neck. From inside the mouth it is well out of the way." },
            { t: "Hypoglossal nerve", why: "It is nearby, but lies deeper and lower, on hyoglossus." },
            { t: "Inferior alveolar nerve", why: "It is safe inside the jaw bone here." }
          ]
        }
      ],
      after: {
        end: "The stone was as big as a date seed. Femi keeps it in a jar on his desk, next to his lunch.",
        pearl: "Swelling at mealtimes means a blocked duct. Feel along it with one finger in the mouth and one under the jaw.",
        see: "lingual_nerve",
        refs: ["scottbrown", "lustmann"]
      }
    },
    {
      id: "third-night",
      region: "sinonasal",
      title: "The nosebleed on the third night",
      hook: "Two packs in his nose, and he is still spitting blood.",
      scene: [
        "Joe drives a taxi. It is his third night in hospital with the same nosebleed. Both packs are in place.",
        "Very little comes out of the front. But he keeps spitting fresh blood into a bowl, and his pulse is climbing."
      ],
      steps: [
        {
          ask: "Where is Joe bleeding from?",
          options: [
            { t: "Far back in the nose", ok: true, why: "Blood from the back runs down the throat, not out of the front. And packs often don't press on the right spot." },
            { t: "The front of the septum (Little's area)", why: "Most nosebleeds start there. But they drip from the front, and stop with a good squeeze or a touch of cautery." },
            { t: "His stomach", why: "He may vomit blood he has swallowed. But this blood is fresh, and comes up without vomiting." },
            { t: "His lungs", why: "That blood is coughed up, and often frothy. He isn't coughing." }
          ]
        },
        {
          ask: "The time for packs is over. Tap the artery you will close with a clip.",
          find: "sphenopalatine",
          view: [-0.6, 1.25, 14],
          hide: ["maxilla", "maxillary_sinus", "middle_ethmoid", "posterior_ethmoid", "palatine", "inferior_concha", "ethmoid", "nasolacrimal"],
          hint: "It enters the back of the nose at the back end of the middle turbinate, and spreads over the side wall and septum.",
          why: "The sphenopalatine artery feeds most of the back of the nose. Closing it where it enters stops the flow at its source, and the packs can come out."
        },
        {
          ask: "You lift the lining at the back of the middle meatus. Which small ridge of bone tells you the artery is just behind it?",
          options: [
            { t: "Crista ethmoidalis", ok: true, why: "This little crest on the palatine bone points to the sphenopalatine foramen, just behind it. Look for more than one branch: the artery often divides before it enters." },
            { t: "Uncinate process", why: "That is at the front of the middle meatus, by the opening of the maxillary sinus. Too far forward." },
            { t: "Agger nasi", why: "That is a bulge at the front, before the middle turbinate even begins." },
            { t: "Crista galli", why: "That one is inside the skull. Please stop." }
          ]
        }
      ],
      after: {
        end: "Two clips, no packs, a full night's sleep. Joe drove home, and wouldn't let you pay for the next taxi.",
        pearl: "Bleeding down the throat despite good packs: think of closing the sphenopalatine artery early, not after a fourth night.",
        more: "Still bleeding after that? Think higher up: the ethmoidal arteries. They come from the internal carotid through the ophthalmic artery, so they are clipped, not blocked from inside the vessel, which would risk the eye.",
        see: "sphenopalatine",
        refs: ["scottbrown", "gray"]
      }
    },
    {
      id: "friday-fish",
      region: "deep_neck",
      title: "Three days after the fish",
      hook: "On Friday, a fish bone scratched her throat. On Monday, her chest hurts.",
      scene: [
        "On Friday Mrs Lindqvist felt a bone scratch on its way down. \"It's nothing,\" she told her family.",
        "On Monday she is grey and shivering. She can't turn her neck, and swallowing is agony. Then she says the words that worry you most: \"Now it hurts here, too.\" Her hand is on her breastbone."
      ],
      steps: [
        {
          ask: "You can have one scan. Which one?",
          options: [
            { t: "CT with contrast of the neck and the chest", ok: true, why: "The pain has moved to her chest, so the scan must follow it. A scan that stops at the collarbones can miss the thing that kills." },
            { t: "CT of the neck only", why: "Half the answer. It would show the abscess in the neck, and not where it has gone." },
            { t: "A side-on X-ray of the neck", why: "It may show swelling and gas, but not how far down the infection has travelled." },
            { t: "A barium swallow", why: "Barium leaking through a hole into her chest would make things worse." }
          ]
        },
        {
          ask: "There is gas behind her gullet, all the way down into the chest. Tap the space it fell through.",
          find: "s_danger",
          also: ["s_retropharyngeal"],
          view: [2.3, 1.75, 28],
          hide: ["pharynx", "constrictors", "oesophagus_trachea", "s_visceral", "vertebrae", "s_prevertebral", "s_carotid", "longus", "scm", "route_danger", "route_retropharyngeal", "route_tonsillar", "route_odontogenic"],
          hint: "Behind the throat, thin and flat, in front of the spine.",
          why: "Behind the throat are two thin spaces. The retropharyngeal space ends in the upper chest. Behind it, the danger space runs from the skull base to the diaphragm, with only loose tissue inside: a lift shaft for infection."
        },
        {
          ask: "The scan shows pus around her heart and lungs. What gives her the best chance?",
          options: [
            { t: "Drain the neck and the chest today, with the chest surgeons", ok: true, why: "Pus in both places needs drains in both places, with strong antibiotics and intensive care. Hours matter." },
            { t: "Drain the neck, and see if the chest settles", why: "It rarely does. Leaving the chest undrained is a well-known way to lose these patients." },
            { t: "Strong antibiotics alone", why: "She needs them now, but they can't get into a big pool of pus." },
            { t: "Drain it through the mouth", why: "Good for a small abscess high behind the throat. It won't reach the chest." }
          ]
        }
      ],
      after: {
        end: "Three weeks, four drains, and the bone, 2 cm long. Mrs Lindqvist went home. She is a vegetarian now.",
        pearl: "Neck infection with chest pain is mediastinitis until the CT says otherwise. Scan the neck and chest together.",
        see: "s_danger",
        refs: ["estrera", "grodinsky", "vieira"]
      }
    },
    {
      id: "spinning-kitchen",
      region: "temporal_bone",
      title: "The ear that spins the room",
      hook: "He put a finger in his ear to scratch it, and the kitchen turned upside down.",
      scene: [
        "Arun is a chef. His left ear has smelled bad and leaked, on and off, for ten years. He is used to it.",
        "Last night it itched, so he pressed a finger into it. The whole kitchen spun. He held on to the stove, let go of his ear, and it stopped. Being a curious man, he did it again."
      ],
      steps: [
        {
          ask: "Pressing on the ear makes the room spin. What does that tell you?",
          options: [
            { t: "Something has worn a hole into his balance organ", ok: true, why: "The pressure of his finger reaches the inner ear through the hole and moves its fluid. With ten years of smelly discharge, the likely cause is a cholesteatoma: skin growing where it shouldn't, eating bone." },
            { t: "Loose crystals in the balance canals (BPPV)", why: "That spins when you turn over in bed or look up, not when you press your ear." },
            { t: "Ménière's disease", why: "Those attacks last for hours, and come without a finger." },
            { t: "Wax", why: "Wax can blunt your hearing, but this ear smells and leaks. It needs a look under the microscope." }
          ]
        },
        {
          ask: "Tap the structure with the hole in it.",
          find: "labyrinth",
          view: [1.8, 1.4, 14],
          hide: ["air_cells", "auricle", "temporal"],
          hint: "Three loops at right angles to each other, deep behind the eardrum.",
          why: "The lateral semicircular canal bulges into the middle ear's back room, the antrum. It is the first part of the inner ear a cholesteatoma meets."
        },
        {
          ask: "In surgery you clear the disease. One thin white sheet of skin still covers the canal. The hole is probably beneath it. What do you do?",
          options: [
            { t: "Leave it until last, lift it gently, and cover the hole at once", ok: true, why: "Finish everything else first. Then lift the sheet without suction, and seal the hole straight away with the patient's own tissue. Some surgeons leave the sheet in place on purpose." },
            { t: "Peel it off early, to get a good look", why: "Now the inner ear is open for the rest of the operation, with drilling and water all around it." },
            { t: "Put the sucker on it, to clear it", why: "Suction on an open inner ear can take his hearing in a second." },
            { t: "Drill round it until you can see the hole", why: "Drilling makes the hole bigger. Here that is the last thing you want." }
          ]
        }
      ],
      after: {
        end: "Arun's ear is dry for the first time in ten years. He can scratch it, too. He checked, several times.",
        pearl: "A smelly ear that makes the patient dizzy has a hole in the inner ear until proved otherwise. Press on the tragus and watch the eyes.",
        more: "A normal test doesn't rule it out. Get a CT of the temporal bone before you operate, and look at the lateral canal.",
        see: "f_lscc",
        refs: ["sanna", "scottbrown"]
      }
    }
  ];
})();
