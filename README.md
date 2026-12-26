# Head & Neck Surgical Anatomy

An interactive web app for learning the surgical anatomy of the head and neck. It has a 3D model you can rotate, structure-by-structure notes with surgical pearls and danger points, step-by-step operative walkthroughs, diagrams, a self-test quiz and references.

The app opens on a **home screen**: a card for every region (its picture, what it covers, how many structures and traced courses it has, and whether its operation has a film), a shelf of the narrated films, and a card to continue in the region you were last in. Once you have used the quizzes, each card shows how many of its structures you have named and your best quiz score; this is kept on the device. The logo, or "Home · all regions" in the region menu, returns to it. What the cards say comes from `js/catalog.js` (`group`, `blurb`) and from `js/catalog-meta.js`, which `node tools/catalog_meta.mjs` regenerates from the region data (`npm test` fails if it is out of date). `node tools/region_thumbs.js` re-renders the pictures in `icons/regions/` from the running app.

Modules so far:

- **Submandibular region** (submandibular triangle, level IB)
- **Oral cavity** (tongue, floor of mouth, hard and soft palate, tonsillar pillars and tonsils, palatal muscles and auditory tubes, with the mouth open), both sides
- **Face & facial muscles** (the muscles of facial expression, the facial nerve branches that supply them, facial vessels, Pitanguy's line and the danger zones), both sides
- **Parotid & facial nerve** (parotid region and extracranial facial nerve)
- **Lateral neck** (neck dissection levels I–VI)
- **Thyroid & central neck** (thyroid, parathyroids, laryngeal nerves, level VI), both sides
- **Larynx** (cartilages, folds, intrinsic muscles, nerves and spaces)
- **Carotid triangle** (carotid bifurcation, jugular vein, cranial nerves IX–XII and the ansa)
- **Skull base** (cranial fossae, foramina, cranial nerves I–XII, the carotid and vertebrobasilar arteries and dural sinuses)
- **Deep neck spaces** (the layers of deep cervical fascia and twelve spaces drawn as volumes), both sides
- **Infratemporal fossa** (pterygoid muscles, TMJ, the mandibular nerve and the maxillary artery and their branches)
- **Pterygopalatine fossa** (its seven openings, the maxillary nerve, the pterygopalatine ganglion and the end of the maxillary artery)
- **Orbit** (bony orbit, globe, extraocular muscles, orbital apex, nerves II–VI and V1, ophthalmic vessels, lacrimal apparatus)
- **Nose & paranasal sinuses** (lateral nasal wall, ostiomeatal unit, frontal, ethmoid, maxillary and sphenoid sinuses and their drainage)
- **Temporal bone & ear** (auricle, ear canal, eardrum, ossicles, middle-ear muscles, cochlea and labyrinth, the facial nerve through the temporal bone, the mastoid), right ear

Every region shows **both sides**. Regions modelled on one side are mirrored across the midline at export, so selecting a structure highlights it on both sides; courses, pins and notes describe the traced side. **Double-click** (or double-tap) a structure to hide it, and use "Show hidden" to bring hidden structures back. The 3D view has baked ambient occlusion and soft shadows for depth.

**Figures** open full screen when tapped. Pinch, Ctrl+scroll or the + and − buttons zoom them up to 5×, and dragging moves around, so the labels can be read on a phone.

Nerves and vessels of surgical importance can be **traced**: pick one from "Trace a course" at the top of the Structures tab, or open it and press "Trace the course". A tracer runs along it from its origin, through its foramina, to its branches and danger points, pinning each point on the model. The path is drawn through bone so it can be followed. Traced courses:
- **Face:** the temporal, zygomatic, buccal, marginal mandibular and cervical branches of the facial nerve to their muscles, and the facial artery to the angular artery.
- **Oral cavity:** the lingual and hypoglossal nerves, the submandibular duct and the lingual artery.
- **Submandibular triangle:** the marginal mandibular, lingual and hypoglossal nerves, and the facial artery.
- **Parotid:** the facial nerve, the external carotid and superficial temporal arteries, and the great auricular nerve.
- **Lateral neck:** the accessory nerve across the posterior triangle, the internal jugular vein, vagus, phrenic and great auricular nerves, and the thoracic duct.
- **Thyroid:** both recurrent laryngeal nerves, the external branch of the superior laryngeal nerve, the superior and inferior thyroid arteries, and the middle thyroid vein.
- **Larynx:** the superior laryngeal nerve and its external branch, and both recurrent laryngeal nerves.
- **Carotid triangle:** the internal and external carotid arteries, the vagus, the hypoglossal loop and ansa cervicalis, the accessory and superior laryngeal nerves, and the superior thyroid artery.
- **Deep neck spaces:** the carotid artery behind the tonsil, the internal jugular vein, the vagus, glossopharyngeal, accessory and hypoglossal nerves and the sympathetic trunk in the poststyloid compartment, and four routes of spread of infection (odontogenic, tonsillar, retropharyngeal and danger space) into the mediastinum.
- **Skull base:** all twelve cranial nerves and V1–V3, the internal carotid, vertebral, basilar and middle meningeal arteries, and the transverse–sigmoid sinus.
- **Infratemporal fossa:** the maxillary artery in its three parts, the middle meningeal artery, V3 to the mental foramen, and the lingual, buccal, auriculotemporal and chorda tympani nerves.
- **Pterygopalatine fossa:** V2 from the trigeminal ganglion to the face, the Vidian nerve, the greater palatine and nasopalatine nerves, and the infraorbital artery.
- **Orbit:** II, III, IV, VI, V1 (frontal nerve), the nasociliary nerve and the ophthalmic artery.
- **Nose & sinuses:** the drainage routes of the frontal, maxillary and sphenoid sinuses, and the anterior ethmoidal artery.
- **Temporal bone & ear:** the facial nerve from the internal acoustic meatus through the geniculate ganglion and second genu to the stylomastoid foramen, and the chorda tympani.

The **Surgery** walkthroughs draw the **incision** on the model, in skin-marker purple, at the steps where it is made: the modified Blair (parotid), the skin-crease incisions for the submandibular gland and deep neck drainage, the hockey-stick neck dissection incision, the Kocher collar (thyroid), the incision along sternocleidomastoid (carotid), the apron (laryngectomy), the hemicoronal incision (infratemporal fossa), the 1 cm margin round a tongue cancer, the cut along the sublingual fold for a ranula, and the postauricular incision for mastoidectomy. Each is built from real landmarks (mandible border, tragus, lobule, mastoid, sternal notch, sternocleidomastoid) and laid on the outer surface of the model, which has no skin layer.

**Rendering**: the 3D models are lit with physically based materials (realistic surface reflectance for wet tissue, and an approximation of light scattering under the surface, which softens and reddens the shadow edges of skin, muscle, glands and mucosa). **Lifelike** (under the model, in every region) shows tissue nearer to the operating field, in a dark studio: fibre bundles and tendon, gland lobules, a red-brown thyroid, wet lining, pearly cartilage, brain and eye. **Render** (under the model) makes a path-traced image of the current view: light is traced bouncing between the structures in a studio of soft boxes, so shadows are soft, crevices darken by themselves and wet surfaces reflect the lights. The image sharpens the longer it stays on screen; **Save image** downloads it. It uses [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT, in `vendor/`), loaded only when Render is first pressed, and needs WebGL 2.

**Films**: operations with a film show **▶ Watch the film** in the Surgery tab: a narrated walkthrough on the 3D model (total thyroidectomy, submandibular gland excision, modified radical neck dissection, superficial parotidectomy, total laryngectomy, cortical mastoidectomy, functional endoscopic sinus surgery). The camera moves to each step, labels mark the key structures (orange for structures at risk), with subtitles and a closing summary. Each film shows the operation being done: drapes, the incision opening, instruments, tissue lifted, tied, cut and removed. They are made by `tools/film/operate.mjs`, which opens the app and draws every frame from the film's folder: `scene.js` (the field and instruments as a function of time, built with the shared kit in `tools/film/kit.js`), `timeline.json` (narration, camera, labels) and `voice.mp3` (the narration, spoken with the Kokoro-82M voice, Apache-2.0; `tools/film/say.py` records a new sentence). What the models lack or show too small, such as fat, thin nerves and vessels, a tumour or a stoma, is drawn for the film. The website carries the films; the installed apps and the offline download play them from the website, so the films need an internet connection.

**Surgeon's-eye views**: an extra view button shows the anatomy the way it is seen in clinic or theatre, lit from the eye: **Otoscope** (the eardrum down the ear canal), **Endoscope** (a 0° endoscope in the right nostril, with the turbinates and septum) and **Laryngoscope** (the glottis from above). Each sets aside what would block the view; any other view button brings everything back.

In the **cortical mastoidectomy**, the bone and air cells are drilled away step by step: the cortex at MacEwen's triangle, then out to the tegmen and sigmoid sinus, then into the antrum and down to the facial nerve, leaving the labyrinth, ossicles and nerve in the cavity.

Each operation also lists its **structures at risk**, each with what injuring it causes (hoarseness, shoulder droop, a numb tongue…). They are tinted orange on the model throughout the walkthrough, and the tint can be switched off.

In a structure's notes, the **names of other structures are links**. Tap one to see it on the model together with the open structure. "Related structures" gathers every structure the notes name and every structure whose notes name this one; › opens its notes.

Every structure, overview and operation ends with its **review status** and a **⚑ Report an error** link. The link opens a GitHub issue that already names the region, structure or step, so a correction can be checked and fixed. Once a specialist has checked a region, add `review: { by: "Name, specialty", date: "2026-11" }` to its data file (or to one structure or operation) and the note says who reviewed it.

**Dissect layer by layer** (top of the Structures tab) peels the region from superficial to deep. Each layer is highlighted and named, with a quick check ("tap the … on the model"); Next lifts it away to show what lies beneath. The order is set per region in `dissection: { keep, order }`.

**☆ Save** on a structure bookmarks it. Bookmarks appear at the top of that region's Structures list. Bookmarks and recently viewed structures from every region show in the search (<kbd>/</kbd>) before you type. Both are kept on the device.

The **Quiz** tab has three modes:
- **Questions**: multiple choice, with explanations.
- **Find it on the model**: tap the named structure in 3D.
- **Name it**: name the highlighted structure from four choices.

Labels and hover names are off during the model quizzes. Structures you miss come back more often, and progress per region is saved on the device (no account).

Every module has a **CT / MRI** tab that slices the 3D model at any level (see below).

> For education only. Check every surgical detail against current atlases and senior guidance before using it in clinical practice.

Also: **search** every region at once (<kbd>/</kbd> or Ctrl-K), links that open a given structure (`#parotid/facial_trunk`), a light/dark/automatic **theme**, a **quick guide** (<kbd>?</kbd>) that can also send the link to a computer, and full **offline** use.

## Install it

Each push to `main` builds the apps and publishes them on the [Releases page](https://github.com/mohammedhanafi2013mh-oss/head-and-neck-surgical-anatomy/releases/latest):

| Device | How |
|---|---|
| **Android** | Download `HN-Anatomy-…-android.apk` on the phone and open it; allow installs from the browser when asked. New versions install over the old one. |
| **Windows** | `…-windows-setup.exe` installs it (Start menu and desktop shortcut); `…-windows-portable.exe` runs without installing. The app isn't code-signed, so SmartScreen may warn: **More info → Run anyway**. |
| **iPhone / iPad** | Open the web app (GitHub Pages: `https://mohammedhanafi2013mh-oss.github.io/head-and-neck-surgical-anatomy/`) in Safari → **Share → Add to Home Screen**. Then open the quick guide and tap **Download all regions for offline use**. |
| **Any browser** | The same web app installs from Chrome or Edge (install icon in the address bar, or "Install app" in the quick guide). |
| **No install** | Unzip `…-web.zip` (or this repository) and open `index.html`. It works offline from the files, with no server. |

**Google Play:** everything for a Play Store listing is ready in [`packaging/play-store/`](packaging/play-store/README.md): a signed app bundle built by CI once the upload-key secrets are added, the listing text, data-safety answers, privacy policy, feature graphic and screenshots, with a step-by-step guide. On phones, the layer buttons fold behind a **Layers** button so they don't cover the model.

GitHub Pages must be turned on once: **Settings → Pages → Source: GitHub Actions**. iPhone apps can only be built and signed on a Mac with an Apple developer account, so iOS uses the installable web app, which works offline like an app.

## Run it from source

Open `index.html` in a modern browser. It works offline: there's no build step and no server, and Three.js (with the path tracer for Render) is bundled in `vendor/`.

To try it on a phone, serve the folder (for example `python3 -m http.server`) and open it from the phone's browser on the same network.

## Tests and app builds

```
npm ci                      # Node 22
npm test                    # builds dist/web, then runs the usability tests
npm run desktop             # runs the desktop app
npm run dist:win            # Windows installer and portable exe (dist/desktop)
npm run android             # copies the web app into an Android project (after: npx cap add android)
```

`tests/usability.mjs` drives the app in headless Chromium the way a user would: it opens every region, every tab, structures and shared links, traces a course, hides and restores structures, searches across regions, steps through the surgery, slices CT, answers the quiz, uses the guide, theme and keyboard, checks a phone screen, and finally downloads everything and reopens regions with the network off. It writes `tests/report/report.html` with timings and screenshots. The GitHub workflow (`.github/workflows/apps.yml`) runs it on every pull request, alongside the Android and Windows builds.

The Android build is signed with `packaging/android-debug.keystore`, a public debug key, so each new APK updates the installed app. It is fine for sideloading but not for the Play Store, which needs a private release key kept in repository secrets.

## What's in the submandibular module

- **3D model**: real anatomical meshes of the right submandibular region from [Z-Anatomy](https://www.z-anatomy.com), with 29 selectable structures. They include the mandible with molars, hyoid, digastric, stylohyoid, mylohyoid, hyoglossus, the submandibular gland and duct, the facial, submental and external carotid arteries, the facial, retromandibular and internal jugular veins, the marginal mandibular, lingual, hypoglossal and mylohyoid nerves, level IA/IB nodes and platysma. A "Surrounding" layer adds the parotid, sublingual gland, masseter, medial pterygoid, genioglossus, geniohyoid and sternocleidomastoid.
  - Rendering uses environment lighting, film-style tone mapping and procedural surface detail: muscle fibres along each muscle's line of pull, gland lobules and bone grain.
  - Drag to rotate, scroll or pinch to zoom, shift-drag, right-drag or two fingers to pan.
  - Tap a structure to open its notes. Toggle layers (bone, muscle, vessels, nerves…). The labels menu shows no labels, some (pins and the selected structure) or all structure labels; the choice is remembered.
- **Structures**: for each one, a summary, relations, blood and nerve supply, surgical relevance, danger points, variations and references. The lingual artery and submandibular ganglion have notes but aren't in the 3D model, because Z-Anatomy doesn't include them.
- **Surgery**: an 8-step transcervical submandibular gland excision. Each step sets the model to the layers you would see at that point and highlights the key structures. Complications are listed at the end.
- **Figures**: original labelled diagrams of the triangle's boundaries and a coronal section.
- **Quiz**: six questions with explanations.
- **References**: textbooks and primary papers (Gray's, Scott-Brown's, Dingman & Grabb, Robbins 2002, and others).

## What's in the lateral neck module

- **3D model**: the left neck from Z-Anatomy. It includes the carotid sheath (common, internal and external carotid, internal jugular vein, vagus), the accessory, hypoglossal and marginal mandibular nerves, the brachial plexus, the sympathetic trunk, sternocleidomastoid, omohyoid, the strap muscles, digastric, the scalenes and the thyroid. The external jugular, subclavian, thyrocervical and vertebral vessels are there too, with bones from the mandible to the clavicle. A "Posterior & deep" layer adds trapezius, levator scapulae, splenius, the vertebrae and the first rib.
  - **Nodes coloured by level** (IA, IB, IIA, III, IV, VA, VB, VI). `tools/export_zanatomy.py` assigns each node to a level from its position against real landmarks: the hyoid and cricoid, sternocleidomastoid's posterior border, the common carotid, the internal jugular vein and the accessory nerve. Z-Anatomy has no level IIB nodes and no accessory-chain nodes, so level V is shown by its superficial lateral cervical nodes; the notes say so.
  - **Drawn structures**: Z-Anatomy lacks the phrenic nerve, great auricular nerve and thoracic duct. The exporter draws them as paths on its anatomy: the phrenic nerve down the front of scalenus anterior, the great auricular nerve from Erb's point across sternocleidomastoid, and the thoracic duct arching behind the carotid sheath into the left venous angle. Their notes are marked as drawn.
- **Structures**: notes for every level and structure, including the ansa cervicalis (notes only).
- **Surgery**: a 9-step modified radical neck dissection (levels I–V), from incision to closure, with complications.
- **Figures**: an original diagram of levels I–VI in the same colours as the 3D nodes.
- **Quiz**: six questions. **References**: Robbins 2002 and 2008, Som 1999, Crile 1906, Bocca 1967, Nahum 1961, Gray's, Scott-Brown's and Shah.

## What's in the face module

- **3D model**: both sides. The muscles of facial expression (frontalis, occipitalis, temporoparietalis, orbicularis oculi, corrugator, procerus, nasalis, depressor septi, orbicularis oris, levator labii superioris, zygomaticus minor and major, levator anguli oris, risorius, depressor anguli oris, depressor labii inferioris, mentalis, platysma), the epicranial aponeurosis, the facial nerve trunk and its five branches, the posterior auricular and mental nerves, the facial, labial, transverse facial and forehead arteries, the facial vein, the parotid and duct, masseter and temporalis, the skull, facial bones, mandible and teeth.
  - Z-Anatomy has no buccinator, auricular muscles or separate levator labii superioris alaeque nasi; buccinator has notes but no model.
  - Z-Anatomy's temporal branch stops in the temple, short of frontalis; its notes say so.
- **Structures**: origin, insertion, action and nerve for every muscle, which surface each is supplied from, and the surgical relevance (facial palsy and eye protection, reanimation, the danger zones, lip repair, filler embolism). Traced courses for the five facial nerve branches and the facial artery.
- **Surgery**: a 9-step bedside facial nerve examination ending in House–Brackmann grading, with pitfalls.
- **Figures**: an original diagram of the five branches and the muscles they supply, with Pitanguy's line and the parotid duct. **Quiz**: six questions.
- **References**: Pitanguy & Ramos 1966, Dingman & Grabb 1962, Davis et al. 1956, Freilinger et al. 1987, Mitz & Peyronie 1976, Seckel, House & Brackmann 1985, Zuker et al. 2000, Gray's and Scott-Brown's.

## What's in the oral cavity module

- **3D model**: both sides, with the mouth open. The mandible and lower teeth turn about the condyles and glide forwards, the hyoid comes down, and the floor of mouth follows. From Z-Anatomy: the jaws and teeth, hyoid, gingiva, genioglossus, hyoglossus, geniohyoid, mylohyoid, anterior bellies of digastric, superior constrictor, palatopharyngeus, auditory (Eustachian) tubes, sublingual and submandibular glands and ducts, lingual, hypoglossal, inferior alveolar and mental nerves and the nerve to mylohyoid, submental, greater palatine and inferior alveolar arteries, lingual veins, orbicularis oris and medial pterygoid. Sculpted for this app, because Z-Anatomy lacks them or models them poorly: the tongue (median sulcus, oral and pharyngeal parts), the hard palate mucosa (incisive papilla, raphe and rugae), the soft palate and uvula, the palatoglossal and palatopharyngeal arches (tonsillar pillars), the palatine tonsils, levator and tensor veli palatini, salpingopharyngeus, styloglossus, the sublingual ducts and a ranula (its own layer). The lingual artery is drawn.
- **Structures**: the layout round hyoglossus, nerve supply, the lingual nerve's loop under the duct, staging by depth of invasion (AJCC 8), elective neck dissection, margins, the tonsil bed and its relations, the palatal muscles and the auditory tube, ranula. Traced courses for the lingual and hypoglossal nerves, the submandibular duct and the lingual artery.
- **Surgery**: two operations to choose between: a 9-step transoral partial glossectomy for a lateral tongue cancer, with the 1 cm margin drawn on the tongue, and an 8-step transoral excision of the sublingual gland for a ranula, with the incision along the sublingual fold and the plunging ranula shown.
- **Figures**: original diagrams of the open mouth with the subsites and the margin round a tumour, the fauces with the pillars and their muscles, and a ranula in coronal section. **Quiz**: ten questions.
- **References**: AJCC 8, D'Cruz et al. 2015, Byers et al. 1997, the RCPath dataset, Harrison 2010, Zhao et al. 2004, Patel et al. 2009, Gray's, Shah and Scott-Brown's.

## What's in the temporal bone & ear module

- **3D model**: the right ear, with the temporal bone translucent. From Z-Anatomy: the temporal bone, auricle, tympanic membrane, malleus, incus and stapes, cochlea, vestibule and semicircular canals, the facial nerve through the bone, chorda tympani, VIII, the petrous internal carotid, the sigmoid sinus and jugular bulb, the auditory tube, sternocleidomastoid and the posterior belly of digastric. The auricle is Z-Anatomy's skin patches joined into one solid, skin-textured ear, with a closed back, a sculpted lobe and the canal opening cut into the concha. Sculpted for this app: the ear canal; the mastoid antrum and air cells, hollow cells carved out of the bone between the cortex and the sigmoid sinus, with the side of the mastoid cut away to show them (`tools/lifelike_ear.py`); tensor tympani and stapedius. An **Otoscope** view looks down the canal at the eardrum. Surgical landmarks are pinned: internal acoustic meatus, geniculate ganglion, stylomastoid foramen, spine of Henle, MacEwen's triangle, mastoid tip, lateral semicircular canal, tegmen, oval and round windows, fossa incudis, cochleariform process.
- **Structures**: notes on every structure, with the segments and branches of the facial nerve, topognosis, the walls of the middle ear and the mastoid landmarks. Traced courses for the facial nerve and chorda tympani.
- **Surgery**: a 9-step cortical (canal wall up) mastoidectomy, from the postauricular incision (drawn on the model) to the facial recess, with its structures at risk.
- **Figures**: original diagrams of a right mastoidectomy cavity and the middle ear opened like a box. **Quiz**: seven questions.
- **References**: Gray's, Proctor, Sanna et al., Glasscock-Shambaugh, Fisch et al. and Scott-Brown's.

## What's in the parotid module

- **3D model**: the right parotid region from Z-Anatomy. The facial nerve is split into the trunk (from the stylomastoid foramen to the pes anserinus) and the temporal, zygomatic, buccal, marginal mandibular, cervical and posterior auricular branches, each selectable. It also has the parotid gland and accessory lobe, the parotid duct, the retromandibular vein, the external carotid, superficial temporal, transverse facial and maxillary arteries, masseter, sternocleidomastoid, the posterior belly of digastric, the styloid muscles, the ear and tragus, and the parotid nodes. The great auricular nerve is drawn for this app. Layers add the parapharyngeal structures (internal carotid, internal jugular, IX–XII) and the facial and deep muscles.
- **Structures**: notes on every structure, with trunk landmarks (tragal pointer, posterior belly of digastric, tympanomastoid suture, styloid), Pitanguy's line, Frey syndrome and the auriculotemporal nerve (notes only).
- **Surgery**: a 9-step superficial parotidectomy. **Figures**: an original diagram of the trunk landmarks and branches. **Quiz**: six questions.

## What's in the thyroid module

- **3D model**: both sides of the central neck from Z-Anatomy. It has the thyroid gland, superior and inferior parathyroids, thymus, larynx (thyroid and cricoid cartilages, arytenoids, epiglottis), trachea and oesophagus. Also the strap muscles, cricothyroid and the inferior constrictor, and the carotid arteries up to the bifurcation. The rest: inferior thyroid arteries and thyrocervical trunks, subclavian arteries and aortic arch, the jugular, brachiocephalic and superior thyroid veins, the vagus nerves, and level VI and lower jugular nodes. "Surrounding" adds sternocleidomastoid and C5–T1.
  - **Drawn structures**: Z-Anatomy has no recurrent or superior laryngeal nerves, superior thyroid artery, or middle and inferior thyroid veins. The exporter draws them on its anatomy:
    - the right recurrent nerve hooks under the subclavian artery and runs obliquely; the left hooks under the arch and climbs vertically in the tracheo-oesophageal groove; both enter the larynx behind the cricothyroid joint
    - the external branch of the superior laryngeal nerve runs to cricothyroid
    - the superior thyroid artery runs from the external carotid to the upper pole
  - The Z-Anatomy gland sits a little higher on the larynx than in most people; the notes say so.
- **Structures**: notes on every structure. Berry's ligament, the tubercle of Zuckerkandl and the non-recurrent laryngeal nerve have notes only. Topics covered: Cernea's external-branch types, parathyroid embryology and position (Akerström), and Simon's triangle.
- **Surgery**: a 10-step total thyroidectomy with nerve monitoring, and its complications, including bedside haematoma release.
- **Figures**: an original posterior-view diagram of the nerves, arteries, parathyroids and Berry's ligament. **Quiz**: six questions.
- **References**: Randolph's textbook, Cernea 1992, Akerström 1984, Pelizzo 1998, Toniato 2004, the international monitoring guideline (Randolph 2011), the ATA central neck dissection consensus (Carty 2009), Robbins 2002 and 2008, Gray's, Scott-Brown's and Shah.

## What's in the larynx module

- **3D model** from Z-Anatomy:
  - Cartilages: thyroid, cricoid, arytenoids with corniculates, the perforated epiglottis, hyoid and upper trachea.
  - Membranes: thyrohyoid, cricothyroid and quadrangular.
  - Intrinsic muscles, each selectable: posterior and lateral cricoarytenoid, interarytenoid, thyroarytenoid and cricothyroid.
  - Optional layers add the strap muscles and constrictors, and the laryngopharynx, tongue base, thyroid and C3–C6.
  - Also the carotids, inferior thyroid arteries, jugular and superior thyroid veins, and the vagus nerves.
  - The "From above" view button looks down into the larynx as at laryngoscopy. A region model can rename its view buttons with `viewLabels`.
- **Drawn structures**: Z-Anatomy has no vocal or vestibular folds, so the exporter draws them. The vocal folds run from the inner thyroid angle to each arytenoid's vocal process, and the vestibular folds sit above them with the ventricle between. It also draws the superior laryngeal nerve and its branches, the ends of the recurrent laryngeal nerves, and the superior thyroid and superior laryngeal arteries.
- **Structures**: notes on every structure. The conus elasticus, pre-epiglottic and paraglottic spaces, and lymphatic drainage by subsite have notes only. Topics include the vocal fold layers (Hirano), muscle actions and nerve supply, and emergency front-of-neck access through the cricothyroid membrane.
- **Surgery**: a 10-step total laryngectomy, including primary tracheo-oesophageal puncture, and its complications.
- **Figures**: original diagrams of the larynx seen at laryngoscopy and a coronal section of the subsites. **Quiz**: six questions.
- **References**: Gray's, Scott-Brown's, Shah, Hirano 1974, Tucker & Smith 1962, Difficult Airway Society 2015, the European Laryngological Society cordectomy classification (Remacle 2000), Singer & Blom 1980, Paydarfar 2006, Cernea 1992 and AJCC 8th edition.

## What's in the carotid triangle module

- **3D model**: the right carotid triangle from Z-Anatomy, with a translucent marker of the triangle itself. It includes:
  - the common, internal and external carotids, with the facial, occipital and ascending pharyngeal arteries
  - the facial, lingual, superior thyroid, retromandibular and external jugular veins
  - the hypoglossal, accessory and glossopharyngeal nerves and the sympathetic trunk
  - sternocleidomastoid, digastric, stylohyoid, the strap muscles, hyoglossus, mylohyoid and the constrictors
  - the mandible, temporal bone, hyoid and larynx, and level II and III nodes; the glands and spine are an optional layer
- **Drawn structures**: Z-Anatomy has no lingual artery, ansa cervicalis, superior thyroid or superior laryngeal artery, or superior laryngeal nerve, so the exporter draws them.
- **Redrawn structures**: at the right bifurcation Z-Anatomy places the internal jugular vein and vagus medial to the carotids, and the loop of the hypoglossal nerve medial to the external carotid. The exporter redraws these segments in their usual positions: the vein lateral, the vagus behind between artery and vein, and XII crossing superficial to both carotids under the occipital artery. The common facial vein is redrawn too. The notes for these structures say they were redrawn.
- **Structures**: notes on every structure. The carotid sinus and carotid body have notes only, including Shamblin's groups for carotid body tumours.
- **Surgery**: a 10-step carotid endarterectomy, from incision to the clamp and release order and patch closure, with complications.
- **Figures**: an original diagram of the triangle's boundaries and contents. **Quiz**: six questions.
- **References**: NASCET 1991, ECST 1998, Rothwell 2004, GALA 2008, ESVS 2023, Shamblin 1971, Rutherford's, Gray's and Shah.

## What's in the skull base module

- **3D model** from Z-Anatomy:
  - Bones of both sides, with the vault removed: occipital, sphenoid, temporal, ethmoid and the orbital plates of the frontal bone. Optional layers add the facial skeleton, mandible, C1–C2 and the tentorium.
  - The brainstem, optic chiasm and tracts, and the pituitary.
  - Nerves (both sides): cranial nerves I–XII with V1–V3, the lingual, inferior alveolar and chorda tympani nerves.
  - Arteries (both sides): the internal carotid and vertebral arteries, the basilar artery, the posterior, middle and anterior cerebral arteries and the cerebellar arteries, and the ophthalmic, middle meningeal and maxillary arteries.
  - Veins (both sides): the cavernous, petrosal, transverse and sigmoid sinuses and the jugular bulb.
  - "From above" and "From below" views; from above, anterior is at the top.
- **Foramina layer**: pins on every foramen and canal. Where Z-Anatomy has a label anchor (foramen magnum, ovale, rotundum, spinosum, optic, hypoglossal, condylar and pterygoid canals) its point is used. The rest are found where the nerve or vessel passing through them meets the bone:
  - jugular foramen and cribriform plate: the nearest point to the bone
  - carotid canal and internal acoustic meatus: the first point inside the bone
  - foramen lacerum and stylomastoid foramen: the last point inside the bone
  - superior orbital fissure: the nearest point to the sphenoid
- **Structures**: notes on every structure and foramen, with what passes through each. Every nerve and the main vessels have a course with origin, foramina and branches.
- **Surgery**: a 9-step endoscopic endonasal transsphenoidal approach to the pituitary, with complications.
- **Figures**: an original diagram of the internal skull base with the foramina and their contents. **Quiz**: six questions.
- **References**: Rhoton, Bouthillier 1996, Cappabianca 2004, Hadad 2006, Fisch 1978, Gray's and Scott-Brown's.

## What's in the deep neck spaces module

- **3D model**: twelve spaces drawn as coloured, translucent volumes, built for this app from the Z-Anatomy structures each space contains or lies between (Z-Anatomy has no fascial spaces).
  - Suprahyoid: parapharyngeal, masticator, parotid, peritonsillar, submandibular, sublingual and submental.
  - Whole length of the neck: retropharyngeal, danger, prevertebral, carotid and visceral.
  - The parapharyngeal space is drawn from anatomical corner points. The constrictors in the source model flare too far laterally for a measured outline.
  - The retropharyngeal and danger spaces are thin layers at the pharynx–longus interface, where the source model has the two touching.
  - Around them: the skull base, mandible, hyoid, larynx, C1–C7, the investing fascia (optional layer), the muscles that bound the spaces, the pharynx, glands, carotids, the redrawn internal jugular vein and vagus, IX, XI and XII above the hyoid, a drawn sympathetic trunk, and the retropharyngeal and level II nodes.
  - Four drawn **routes of spread** (orange): odontogenic (lower molars → submandibular → parapharyngeal), tonsillar (peritonsillar → parapharyngeal → carotid sheath → mediastinum), retropharyngeal (Rouvière node → upper mediastinum) and danger space (through the alar fascia → towards the diaphragm). They are schematic paths, not measured anatomy.
- **Structures**: notes on every space and fascial layer (boundaries, contents, how infection spreads and how it is drained), and on the investing, buccopharyngeal, alar, prevertebral and buccal fasciae. Traced courses for the carotid, jugular, lower cranial nerves, sympathetic trunk and the four routes of spread.
- **CT / MRI**: the spaces are labelled on the simulated slices, which is how they are usually seen in practice.
- **Surgery**: an 8-step transcervical drainage of a parapharyngeal and submandibular abscess.
- **Figures**: original diagrams of an axial section at the oropharynx and a midline sagittal view of how far the retropharyngeal, danger and prevertebral spaces extend. **Quiz**: six questions.
- **References**: Grodinsky & Holyoke 1938, Harnsberger & Osborn 1991, Vieira 2008, Lemierre 1936, Estrera 1983, Gray's, Scott-Brown's and Shah.

## What's in the infratemporal fossa module

- **3D model** (both sides) from Z-Anatomy:
  - Bones: the mandible, maxilla and palatine bone, zygomatic, sphenoid, temporal and the lower parietal bone. The mandible is translucent so the fossa shows through the ramus.
  - The TMJ capsule and disc, and the sphenomandibular, stylomandibular and pterygospinous ligaments.
  - Muscles: both heads of lateral pterygoid and medial pterygoid. Masseter, temporalis and the parotid are an optional layer.
  - Nerves: V3 with its divisions, the inferior alveolar, lingual, buccal and mylohyoid nerves, the chorda tympani, V2 and the facial nerve.
  - Arteries: the maxillary artery and its branches (middle and accessory meningeal, inferior alveolar, deep temporal, buccal, posterior superior alveolar, descending palatine, sphenopalatine, artery of the pterygoid canal), the external and internal carotids and the superficial temporal artery.
  - Veins: the maxillary and retromandibular veins and the internal jugular vein. Z-Anatomy has no model of the pterygoid plexus.
  - Drawn for this app (Z-Anatomy lacks them): the auriculotemporal nerve with its two roots around the middle meningeal artery, the masseteric, deep temporal and medial pterygoid nerves, and the otic ganglion.
  - A translucent outline of the fossa (optional layer).
- **Foramina & landmarks layer**: pins on foramen ovale and spinosum, the spine of the sphenoid, the lateral pterygoid plate, the mandibular foramen, the mandibular notch, the pterygomaxillary fissure and the stylomastoid foramen.
- **Structures**: notes on every structure, with courses for the maxillary and middle meningeal arteries and the main V3 branches. Includes the inferior alveolar and posterior superior alveolar blocks and third molar surgery.
- **Surgery**: a 10-step lateral (preauricular–subtemporal) approach to the infratemporal fossa, with complications.
- **Figures**: original diagrams of the fossa with the ramus removed and of the three parts of the maxillary artery. **Quiz**: six questions.
- **References**: Fisch 1978, Sekhar 1987, Pogrel & Thamby 2000, Malamed, Frey 1923, Rhoton, Gray's, Scott-Brown's and Shah.

## What's in the pterygopalatine fossa module

- **3D model** (both sides) from Z-Anatomy:
  - Bones: the maxilla, palatine bone, sphenoid, vomer, ethmoid and inferior concha, and zygomatic bone, translucent so the fossa shows.
  - The maxillary nerve, and the third part of the maxillary artery with the infraorbital, posterior superior alveolar, descending and greater palatine, sphenopalatine and pterygoid canal branches.
  - Optional layer: the nasal lining, pterygoid muscles, Eustachian tube and petrous carotid.
  - Drawn for this app (Z-Anatomy lacks them): the pterygopalatine ganglion and its roots from V2, and the Vidian, greater and lesser palatine, nasopalatine, posterior superior alveolar, zygomatic and pharyngeal nerves.
  - Z-Anatomy runs its "artery of the pterygoid canal" medially towards the sphenopalatine foramen; the notes say its course in the model is unreliable.
- **Openings layer**: pins on foramen rotundum, the pterygoid canal, the pterygomaxillary fissure, the sphenopalatine foramen, the inferior orbital fissure, the greater palatine canal and the incisive canal.
- **Structures**: notes on every structure and opening.
- **Surgery**: a 9-step endoscopic transnasal approach to the fossa, starting with sphenopalatine artery ligation.
- **Figures**: an original diagram of the seven openings and what passes through them. **Quiz**: six questions.
- **References**: Kassam 2008 (the Vidian canal as a landmark), Snyderman 1999, Holman & Miller 1965, Rhoton, Gray's and Scott-Brown's.

## What's in the orbit module

- **3D model** (both sides) from Z-Anatomy:
  - Translucent orbital bones: frontal, sphenoid, ethmoid, maxilla, zygomatic, lacrimal and nasal.
  - The globe with iris, lens and retina, the tarsal plates and Lockwood's ligament.
  - Levator, the four recti, both obliques with the trochlea, and the common tendinous ring.
  - The lacrimal gland and drainage system.
  - Nerves II, III, IV, VI, V1 (frontal branch) and V2; the ophthalmic artery and its branches; the ophthalmic veins. The carotid and cavernous sinus are an optional layer.
  - Drawn for this app (Z-Anatomy lacks them): the nasociliary nerve with its ethmoidal and long ciliary branches, the lacrimal nerve, the ciliary ganglion with its roots, and the short ciliary nerves.
  - Z-Anatomy's "central retinal artery" object holds 82 vessel curves; only its main vessel to the globe is exported.
  - "From above" and "Front" views.
- **Foramina layer**: pins on the optic canal, superior and inferior orbital fissures, anterior and posterior ethmoidal foramina, supraorbital notch and trochlear fovea.
- **Structures**: notes on every structure, including the contents of the superior orbital fissure in and outside the ring, muscle actions and testing, the 24–12–6 rule, and the ciliary ganglion pathway.
- **Surgery**: a 9-step orbital floor fracture repair through a transconjunctival approach.
- **Figures**: an original diagram of the orbital apex seen from the front. **Quiz**: six questions.
- **References**: Rontal 1979, Tessier 1973, Kanski's, Rhoton, Gray's and Scott-Brown's.

## What's in the nose & paranasal sinuses module

- **3D model** (both sides) from Z-Anatomy:
  - Translucent bones: frontal, ethmoid with the conchae, inferior concha, maxilla, sphenoid, vomer, nasal, lacrimal and palatine.
  - The septal, upper and lower lateral cartilages.
  - The frontal and sphenoid sinuses and the anterior, middle and posterior ethmoid cells.
  - The nasolacrimal duct, the olfactory, optic and maxillary nerves, and the ethmoidal, sphenopalatine and palatine arteries.
  - Optional layers: the nasal lining, nasopharynx, globe and medial rectus, carotid and pituitary.
  - Built for this app: the **maxillary sinus**. Z-Anatomy's maxilla is solid, so the exporter's new `interior` space type lofts the inside of the maxillary body, 1.5 mm in from its surface. Also drawn: **drainage routes** from the frontal, maxillary and sphenoid sinuses to their openings.
- **Openings layer**: pins on the maxillary ostium, frontal recess and sphenoid ostium (approximate positions), the nasolacrimal duct opening, sphenopalatine foramen, cribriform plate and anterior ethmoidal foramen.
- **Structures**: notes on every structure, including the ostiomeatal unit, the basal lamella, Keros, Onodi cells, the sphenoid's lateral wall and the CLOSE checklist.
- **Surgery**: a 9-step functional endoscopic sinus surgery.
- **Figures**: an original coronal diagram of the ostiomeatal unit. **Quiz**: six questions.
- **References**: Stammberger, Lund 2014 (EPOS terminology), Keros 1962, Wormald 2016 (IFAC), Chandler 1970, Rhoton, Gray's and Scott-Brown's.

## CT / MRI cross-sections

The CT / MRI tab (`js/sections.js`) cuts the current region's 3D model with an axial, coronal or sagittal plane:

- The cut surface of every structure is filled by stencil capping and shaded as **CT** (soft-tissue window, contrast-filled vessels), **T1 MRI** (bright fat, dark flow voids) or **anatomy colours**.
- Orientation follows radiology convention: axial viewed from the feet with the patient's right on the image left; R/L/A/P/S/I markers and a 1 cm scale bar are shown.
- Structures on the slice are labelled, with vessels and nerves first. Hover names any structure; clicking selects it in the 3D view.
- The 3D model stays whole, and the slice is drawn on it as a moving outline (the cursor). Ticking "Cut the 3D model open" removes the side of the model the slice is viewed from, so the cut faces show.
- These are **simulations from the model, not patient imaging**. Fat and skin aren't modelled; the body outline is estimated from the structures the slice cuts (convex hull grown by 6 mm).

### Real CT and MRI (Visible Human)

The same tab has **Real CT** and **Real MRI** modes showing scans of the Visible Human male from the U.S. National Library of Medicine. This is the body BodyParts3D, and so Z-Anatomy, was built from.

- **Real CT** (post-mortem, no contrast; axial, plus coronal and sagittal reconstructions; soft-tissue and bone windows) is **matched to the model slice**:
  - **Global fit:** `tools/register_vhp_ct.py` registers the model's skeleton to the CT skeleton by ICP: median bone surface distance 1.5 mm, 90th percentile 5.9 mm, 3° rotation.
  - **Per-region refinement:** `tools/refine_vhp_registration.py` re-fits each region on its own bones and keeps the result where it is clearly better. Thyroid: 2.9 → 1.7 mm. Larynx: 1.4 → 1.1 mm. The other regions were already about 1 mm.
  - **Display:** the app picks the CT slice at the model slice's level and shows the whole body cross-section, framed from boxes recorded by `tools/add_ct_body_boxes.py`.
  - **Labels, hover and outlines** come from the registered model, so treat them as approximate for soft tissue.
- **Real MRI** (T1 and T2, axial and coronal) was scanned separately. `tools/register_vhp_mri.py` matches each MR frame to the CT by the body outline (rigid; the axial series covers the head, the coronal series the head and neck). Through the CT it is matched to the model, so the model slice follows the MRI slice, and **labels, hover names and outlines** appear on the MRI wherever its slice crosses the region. They are approximate: a few millimetres, more for soft tissue that moved between scans.
- Data: NCI Imaging Data Commons collection `nlm_visible_human_project` (patient VHP-M), used under the National Library of Medicine terms and conditions (May 21, 2019). Credit: *Courtesy of the U.S. National Library of Medicine.*

To regenerate `data/scans/`:

```
pip install idc-index pydicom scipy pillow
# 1. Download VHP-M from the Imaging Data Commons with idc-index: the 844-slice CT series
#    and the MR series "T1 AXIAL", "AXIAL T2", "T1 CORONAL", "T2 CORONAL NECK" (into MR_ROOT/MR_<uid>/).
python tools/export_model_bones.py Z-Anatomy/Startup.blend model_bone_mm.npy      # needs bpy
python tools/register_vhp_ct.py CT_SERIES_DIR model_bone_mm.npy WORK_DIR
python tools/export_vhp_scans.py WORK_DIR MR_ROOT data/scans
python tools/add_ct_body_boxes.py data/scans
python tools/refine_vhp_registration.py WORK_DIR data/scans/vhp-scans.js data/*-meshes.js
python tools/register_vhp_mri.py WORK_DIR MR_ROOT data/scans/vhp-scans.js
```

## Project layout

```
index.html                     page shell
styles.css                     styles (light and dark mode)
js/catalog.js                  list of regions and the scripts each one loads on first use
js/catalog-meta.js             counts, operations and films for the home screen (generated by tools/catalog_meta.mjs)
data/<region>.js               all text content for a region: structures, steps, quiz, references
data/<region>-meshes.js        packed 3D meshes (generated; CC BY-SA, see below)
js/models/<region>-model.js    camera, view angles and tissue type per structure
js/viewer.js                   Three.js viewer: mesh decoding, camera controls, picking, labels, layers, materials
js/sections.js                 CT / MRI-style cross-sections through the 3D model
js/photo.js                    Render: the path-traced image of the current view
js/scans.js                    real Visible Human CT and MRI, both registered to the model
data/scans/                    CT and MRI slice sprite sheets and manifest (generated)
tools/export_vhp_scans.py      exports the Visible Human scans for the app
tools/film/                    makes the narrated films (films/<name>/)
tools/export_zanatomy.py       exports each region's meshes from the Z-Anatomy Blender file
tools/lifelike_mouth.py        the open mouth: tongue, lining, lips and face skin; run it again after exporting the oral cavity (Blender 5.3)
tools/store_shots.mjs          the Google Play pictures, from the running app
tools/lifelike_parotid.py      fat and a joined ear for the parotid's Lifelike look (Blender 5.3)
js/figures.js                  inline SVG diagrams
js/app.js                      UI: tabs, cards, walkthrough, quiz, search, theme, guide, offline
vendor/three.min.js            Three.js r159 (MIT)
manifest.webmanifest, sw.js    installable web app and offline cache
icons/                         app icons (icon.svg is the source)
tools/build_web.mjs            copies the web app to dist/web and lists its files for offline download
tests/usability.mjs            usability tests and report
desktop/main.js                desktop app (Electron) around dist/web
capacitor.config.json          Android app (Capacitor) around dist/web
.github/workflows/apps.yml     tests, Android and Windows builds, releases, GitHub Pages
```

## Adding a region

1. Copy `data/submandibular.js` to `data/<region>.js` and register it as `window.ANATOMY.regions.<region>`.
2. Add an entry to `REGIONS` in `tools/export_zanatomy.py` (app id → Z-Anatomy object names, centre, curve thickness, clipping) and export to `data/<region>-meshes.js`.
3. Add `js/models/<region>-model.js` with the region's camera, view angles and tissue types (copy an existing one).
4. Add the region and its three scripts to `js/catalog.js`, then run `node tools/catalog_meta.mjs`. It then appears in the region picker, and `index.html#<region>` opens it directly.

### Regenerating the meshes

```
pip install bpy                      # Blender as a Python module (Python 3.13)
git clone https://github.com/Z-Anatomy/models-of-human-anatomy
unzip models-of-human-anatomy/Z-Anatomy.zip Z-Anatomy/Startup.blend
python tools/export_zanatomy.py Z-Anatomy/Startup.blend submandibular data/submandibular-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend face data/face-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend oral_cavity data/oral-cavity-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend parotid data/parotid-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend lateral_neck data/lateral-neck-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend thyroid data/thyroid-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend larynx data/larynx-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend carotid data/carotid-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend temporal_bone data/temporal-bone-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend skull_base data/skull-base-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend deep_neck data/deep-neck-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend infratemporal data/infratemporal-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend pterygopalatine data/pterygopalatine-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend orbit data/orbit-meshes.js
python tools/export_zanatomy.py Z-Anatomy/Startup.blend sinonasal data/sinonasal-meshes.js
```

## Licensing and credits

- **3D meshes** (`data/*-meshes.js`): [Z-Anatomy](https://www.z-anatomy.com), CC BY-SA 4.0, based on BodyParts3D © The Database Center for Life Science, CC BY-SA 2.1 JP (Mitsuhashi N, et al. *Nucleic Acids Res.* 2009;37:D782–5). Anything derived from these meshes must keep the attribution and the same licence.
- **CT and MRI** (`data/scans/`): Visible Human Project, courtesy of the U.S. National Library of Medicine (National Library of Medicine terms and conditions, May 21, 2019), obtained through the NCI Imaging Data Commons.
- **Three.js** (`vendor/`): MIT.
- **Text, diagrams and code**: original to this project.

Do not add images from copyrighted atlases (Netter, Grant's, modern Gray's, Rohen, surgical atlases). Cite them as references instead. Other open sources: Gray's Anatomy (1918) illustrations are public domain; for Wikimedia Commons and Radiopaedia, check each image's licence.

## Roadmap

- More regions: posterior triangle
- Contrast-enhanced, openly licensed clinical CT/MRI alongside the Visible Human scans
- App store releases (Play Store with a private signing key; iOS needs a Mac and an Apple developer account)
