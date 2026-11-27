/* ============================================================
   Consider It Picked — movement database

   These are activity suggestions for generally healthy adults,
   not individualized training prescriptions. `mets` contains a
   low/high MET range used for a deliberately broad calorie estimate.
   `aerobic` is the approximate number of guideline-equivalent aerobic
   minutes contributed by the session; vigorous minutes count double.

   `emoji`, `level`, and `equipment` power compact card metadata and
   the optional At Home filter groups. `settings` powers the At Home
   and Work Out Nearby browsers.
   Nearby activities include a destination-specific Maps query so a
   yoga suggestion finds a yoga studio, swimming finds a pool, etc.
   Photos are curated by hand: `img` holds one vetted Wikimedia Commons
   photo (500px thumbnail, file name for the credit link, licence), and
   `noPhoto: true` marks a workout with no acceptable free photo yet, which
   keeps its placeholder figure. Workouts never look photos up at runtime;
   automatic filename matching kept surfacing papers, scanned books and
   animals. The credit and licence link in the detail view is unchanged.
   `wiki` and `imageQuery` remain as search hints for finding replacements.
   ============================================================ */

const MOVEMENTS = [
  {
    id: "brisk-walk", name: "Brisk Walk", emoji: "🚶", kind: "cardio", focus: "full",
    duration: 30, mets: [4, 5], intensity: "Moderate", aerobic: 30, strength: false,
    level: "beginner", equipment: [],
    settings: ["nearby"], tags: ["outdoors", "no-equipment", "steady"], grad: ["#dce6db", "#c8d8c6"],
    desc: "Walk fast enough that you can talk but not sing. Keep the route familiar, let your arms swing, and settle into a sustainable pace.",
    benefit: "A straightforward way to add moderate aerobic activity without turning the day into a training project.",
    youtube: "30 minute brisk walking workout beginner", maps: "walking trail or park near me", venue: "Park or walking trail",
    wiki: "Walking", imageQuery: "brisk fitness walking exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Power_Walking.jpg/500px-Power_Walking.jpg", file: "File:Power Walking.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "walk-break", name: "15-Minute Walk Break", emoji: "🚶", kind: "cardio", focus: "full",
    duration: 15, mets: [3, 4], intensity: "Light–moderate", aerobic: 15, strength: false,
    level: "beginner", equipment: [],
    settings: ["nearby"], tags: ["quick", "outdoors", "no-equipment", "gentle"], grad: ["#e5e5d8", "#d5d7c2"],
    desc: "Step away for one short, purposeful walk. A comfortable-to-brisk pace is enough; the goal is simply to replace sitting with movement.",
    benefit: "Short bouts count, and a small walk is often the easiest useful choice on a busy or low-energy day.",
    youtube: "15 minute indoor walking workout beginner", maps: "park near me", venue: "Nearby park",
    wiki: "Walking", imageQuery: "walking exercise outdoors",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9f/Woman_power_walking.jpg/500px-Woman_power_walking.jpg", file: "File:Woman power walking.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "walk-jog", name: "Walk–Jog Intervals", emoji: "🏃", kind: "cardio", focus: "full",
    duration: 25, mets: [5.5, 8], intensity: "Moderate–vigorous", aerobic: 35, strength: false,
    level: "intermediate", equipment: [],
    settings: ["nearby"], tags: ["outdoors", "no-equipment", "challenging"], grad: ["#e7d9d1", "#d9c2b5"],
    desc: "Alternate relaxed jogging with walking, keeping the effort controlled. Slow down whenever you cannot recover comfortably during the walk portions.",
    benefit: "Intervals add a little vigorous activity while keeping the session adjustable and approachable.",
    youtube: "25 minute beginner walk jog interval workout", maps: "running track or park near me", venue: "Track or park",
    wiki: "Jogging", imageQuery: "jogging running exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e5/Jogging_couple.jpg/500px-Jogging_couple.jpg", file: "File:Jogging couple.jpg", repo: "commons", license: "CC BY-SA 2.0" }]
  },
  {
    id: "outdoor-cycle", name: "Easy Bike Ride", emoji: "🚴", kind: "cardio", focus: "lower",
    duration: 30, mets: [4, 6], intensity: "Moderate", aerobic: 30, strength: false,
    level: "beginner", equipment: ["bicycle"],
    settings: ["nearby"], tags: ["outdoors", "steady"], grad: ["#dbe4e5", "#c4d4d6"],
    desc: "Ride a familiar, low-traffic route at a pace that raises your breathing while still feeling sustainable.",
    benefit: "Cycling builds aerobic minutes with less impact than running and makes an ordinary route feel like a real session.",
    youtube: "beginner outdoor cycling safety warm up", maps: "bike trail near me", venue: "Bike trail",
    wiki: "Cycling", imageQuery: "recreational cycling exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Most_rowerowy_-_%C5%9Arodula%2C_Sosnowiec.jpg/500px-Most_rowerowy_-_%C5%9Arodula%2C_Sosnowiec.jpg", file: "File:Most rowerowy - Środula, Sosnowiec.jpg", repo: "commons", license: "CC BY 3.0" }]
  },
  {
    id: "dance-cardio", name: "Dance Cardio", emoji: "💃", kind: "cardio", focus: "full",
    duration: 20, mets: [5, 7.5], intensity: "Moderate–vigorous", aerobic: 25, strength: false,
    level: "beginner", equipment: [],
    settings: ["home", "nearby"], tags: ["class", "no-equipment", "fun"], grad: ["#e6dce7", "#d3c5d6"],
    desc: "Follow a beginner routine or keep moving through a few favorite songs. Coordination matters less than staying comfortably active.",
    benefit: "A playful aerobic option for days when a conventional workout sounds unappealing.",
    youtube: "20 minute beginner dance cardio workout low impact", maps: "dance fitness studio near me", venue: "Dance studio",
    wiki: "Dance", imageQuery: "dance fitness aerobic exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/38/US_Army_52862_Zumba_adds_Latin_dance_to_fitness_routine.jpg/500px-US_Army_52862_Zumba_adds_Latin_dance_to_fitness_routine.jpg", file: "File:US Army 52862 Zumba adds Latin dance to fitness routine.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "swim", name: "Easy Lap Swim", emoji: "🏊", kind: "cardio", focus: "full",
    duration: 30, mets: [5, 8], intensity: "Moderate–vigorous", aerobic: 40, strength: false,
    level: "beginner", equipment: ["pool"],
    settings: ["nearby"], tags: ["pool", "low-impact", "steady"], grad: ["#d7e5e8", "#bfd6dc"],
    desc: "Swim easy, repeatable laps with rests as needed. Choose a stroke and pace you already know rather than chasing speed.",
    benefit: "Swimming develops aerobic fitness with low joint impact and uses the whole body.",
    youtube: "30 minute beginner lap swimming workout", maps: "lap swimming pool near me", venue: "Swimming pool",
    wiki: "Swimming", imageQuery: "lap swimming exercise pool",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/38/Retiree_reaches_swimming_milestone_%287831945888%29.jpg/500px-Retiree_reaches_swimming_milestone_%287831945888%29.jpg", file: "File:Retiree reaches swimming milestone (7831945888).jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "hike", name: "Local Hike", emoji: "🥾", kind: "cardio", focus: "lower",
    duration: 45, mets: [5, 7], intensity: "Moderate", aerobic: 45, strength: false,
    level: "beginner", equipment: [],
    settings: ["nearby"], tags: ["outdoors", "no-equipment", "longer"], grad: ["#dde3d5", "#c7d2bd"],
    desc: "Choose a familiar route appropriate for the weather and daylight. Keep a steady pace and turn back before fatigue affects your footing.",
    benefit: "A longer outdoor option that combines aerobic movement, changing terrain, and time away from screens.",
    youtube: "beginner hiking preparation and warm up", maps: "easy hiking trail near me", venue: "Hiking trail",
    wiki: "Hiking", imageQuery: "hiking exercise trail",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Grand_Canyon_NP_Bright_Angel_Trail_Group_Hiking_0215_%285446827686%29.jpg/500px-Grand_Canyon_NP_Bright_Angel_Trail_Group_Hiking_0215_%285446827686%29.jpg", file: "File:Grand Canyon NP Bright Angel Trail Group Hiking 0215 (5446827686).jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "bodyweight-full", name: "Full-Body Bodyweight", emoji: "🤸", kind: "strength", focus: "full",
    duration: 20, mets: [4, 6], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: [],
    settings: ["home"], tags: ["no-equipment", "quick"], grad: ["#e5ddd4", "#d7c8ba"],
    desc: "Use controlled versions of squats, wall or floor push-ups, hinges, and core work. Stop well before form breaks down.",
    benefit: "A short session that works the major muscle groups without requiring a trip to the gym.",
    youtube: "20 minute beginner full body bodyweight strength workout no equipment", maps: "", venue: "",
    wiki: "Calisthenics", imageQuery: "bodyweight calisthenics exercise workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f5/Burpee_5_Thrust.jpg/500px-Burpee_5_Thrust.jpg", file: "File:Burpee 5 Thrust.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "gym-full", name: "Full-Body Gym Session", emoji: "🏋️", kind: "strength", focus: "full",
    duration: 40, mets: [3.5, 6], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["gym"],
    settings: ["nearby"], tags: ["gym", "longer"], grad: ["#dcdde3", "#c8cad4"],
    desc: "Choose familiar pushing, pulling, leg-press or squatting, hinging, and core movements. Use loads you can control throughout every repetition.",
    benefit: "One efficient session can cover the major movement patterns and contribute to the weekly strength target.",
    youtube: "40 minute beginner full body gym strength workout", maps: "full service gym with weight machines near me", venue: "Full-service gym",
    wiki: "Weight training", imageQuery: "full body weight training gym exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Janek_%2815049563886%29.jpg/500px-Janek_%2815049563886%29.jpg", file: "File:Janek (15049563886).jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "upper-strength", name: "Upper-Body Strength", emoji: "💪", kind: "strength", focus: "upper",
    duration: 30, mets: [3.5, 6], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["dumbbells"],
    settings: ["home", "nearby"], tags: ["gym"], grad: ["#e2dcd7", "#d1c5bd"],
    desc: "Use familiar presses, rows, and arm work with dumbbells, bands, machines, or bodyweight. Favor smooth repetitions over heavy attempts.",
    benefit: "A focused strength option that pairs well with a lower-body or full-body session later in the week.",
    youtube: "30 minute beginner upper body strength workout dumbbells", maps: "gym with dumbbells and weight machines near me", venue: "Strength gym",
    wiki: "Strength training", imageQuery: "upper body strength training dumbbells",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Girl_exercising_doing_dumbbell_curls.jpg/500px-Girl_exercising_doing_dumbbell_curls.jpg", file: "File:Girl exercising doing dumbbell curls.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "lower-strength", name: "Lower-Body Strength", emoji: "🦵", kind: "strength", focus: "lower",
    duration: 30, mets: [3.5, 6], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: [],
    settings: ["home", "nearby"], tags: ["gym"], grad: ["#e2dfd4", "#d1cab8"],
    desc: "Use controlled squats or sit-to-stands, hinges, step-ups, and calf work with a setup you already know. Leave a few comfortable repetitions in reserve.",
    benefit: "Lower-body strength supports everyday movement and balances weeks dominated by walking or upper-body work.",
    youtube: "30 minute beginner lower body strength workout", maps: "gym with leg press and squat equipment near me", venue: "Strength gym",
    wiki: "Squat (exercise)", imageQuery: "squat lower body strength exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Marine_Corps_officer_candidate_participate_in_physical_training.jpg/500px-Marine_Corps_officer_candidate_participate_in_physical_training.jpg", file: "File:Marine Corps officer candidate participate in physical training.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "resistance-bands", name: "Resistance-Band Circuit", emoji: "➰", kind: "strength", focus: "full",
    duration: 25, mets: [3.5, 5.5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["bands"],
    settings: ["home"], tags: ["quick"], grad: ["#e5dadd", "#d5c4c8"],
    desc: "Work through familiar band rows, presses, squats, hinges, and side steps. Check the band for damage and keep it anchored securely.",
    benefit: "Bands make a balanced strength session possible in a small space with easily adjustable resistance.",
    youtube: "25 minute beginner full body resistance band workout", maps: "", venue: "",
    wiki: "Resistance band", imageQuery: "resistance band strength exercise workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Attractive_young_woman_have_exercise_with_tape_in_the_gym._Sport_gym_concept.jpg/500px-Attractive_young_woman_have_exercise_with_tape_in_the_gym._Sport_gym_concept.jpg", file: "File:Attractive young woman have exercise with tape in the gym. Sport gym concept.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "pilates", name: "Beginner Pilates", emoji: "🧘", kind: "mobility", focus: "core",
    duration: 25, mets: [3, 4], intensity: "Light–moderate", aerobic: 0, strength: false,
    level: "beginner", equipment: ["mat"],
    settings: ["home", "nearby"], tags: ["class", "no-equipment", "low-impact"], grad: ["#e2dfe6", "#cec9d7"],
    desc: "Choose a beginner mat session emphasizing controlled breathing, trunk stability, and comfortable ranges of motion.",
    benefit: "A lower-impact choice for core control and movement quality when harder cardio or lifting does not appeal.",
    youtube: "25 minute beginner mat pilates workout", maps: "beginner mat Pilates studio near me", venue: "Pilates studio",
    wiki: "Pilates", imageQuery: "Pilates mat exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Pilates-hundred-sata.jpg/500px-Pilates-hundred-sata.jpg", file: "File:Pilates-hundred-sata.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "gentle-yoga", name: "Gentle Yoga Flow", emoji: "🧘", kind: "mobility", focus: "full",
    duration: 20, mets: [2.3, 3.5], intensity: "Light", aerobic: 0, strength: false,
    level: "beginner", equipment: ["mat"],
    settings: ["home", "nearby"], tags: ["class", "no-equipment", "gentle"], grad: ["#dfe6dc", "#cad8c6"],
    desc: "Move through comfortable standing and floor poses without forcing depth. Use support and skip anything that causes pain.",
    benefit: "A calm way to maintain mobility and break up sedentary time, especially after a demanding day.",
    youtube: "20 minute gentle yoga beginner full body", maps: "beginner yoga studio near me", venue: "Yoga studio",
    wiki: "Yoga", imageQuery: "gentle yoga exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Platinum_Yoga.jpg/500px-Platinum_Yoga.jpg", file: "File:Platinum Yoga.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "mobility-reset", name: "10-Minute Mobility Reset", emoji: "🔄", kind: "recovery", focus: "full",
    duration: 10, mets: [2, 3], intensity: "Light", aerobic: 0, strength: false,
    level: "beginner", equipment: [],
    settings: ["home"], tags: ["quick", "no-equipment", "gentle"], grad: ["#e6e2d8", "#d6cfbf"],
    desc: "Gently move the neck, shoulders, upper back, hips, and ankles through ranges that feel easy today. This should feel restorative, not painful.",
    benefit: "A useful minimum on low-energy days and a simple way to interrupt a long period of sitting.",
    youtube: "10 minute gentle full body mobility routine beginner", maps: "", venue: "",
    wiki: "Stretching", imageQuery: "full body mobility stretching exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Woman_stretches_and_relaxes_at_home_in_living_room.jpg/500px-Woman_stretches_and_relaxes_at_home_in_living_room.jpg", file: "File:Woman stretches and relaxes at home in living room.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "core-stability", name: "Core Stability", emoji: "🧱", kind: "strength", focus: "core",
    duration: 15, mets: [3, 5], intensity: "Moderate", aerobic: 0, strength: false,
    level: "beginner", equipment: ["mat"],
    settings: ["home"], tags: ["quick", "no-equipment"], grad: ["#e0ded8", "#cdc9c0"],
    desc: "Use controlled dead bugs, bird dogs, side-plank variations, and bridges. Choose versions that let you breathe normally and keep good control.",
    benefit: "A compact accessory session when a complete workout does not fit, without pretending it replaces full-body strength work.",
    youtube: "15 minute beginner core stability workout no equipment", maps: "", venue: "",
    wiki: "Plank (exercise)", imageQuery: "core stability plank exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ee/Plank.jpg/500px-Plank.jpg", file: "File:Plank.jpg", repo: "commons", license: "CC BY-SA 3.0" }]
  },
  {
    id: "active-recovery", name: "Active Recovery", emoji: "🌿", kind: "recovery", focus: "full",
    duration: 15, mets: [2, 3.3], intensity: "Light", aerobic: 0, strength: false,
    level: "beginner", equipment: [],
    settings: ["home"], tags: ["quick", "gentle", "no-equipment"], grad: ["#e1e7df", "#ccd8ca"],
    desc: "Combine easy marching in place with comfortable mobility movements. Keep the pace deliberately light and finish feeling better than when you started.",
    benefit: "Recovery is a valid training choice after recent strength or harder aerobic activity.",
    youtube: "15 minute active recovery mobility beginner at home", maps: "", venue: "",
    wiki: "Stretching", imageQuery: "active recovery mobility exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Foam_rolling.jpg/500px-Foam_rolling.jpg", file: "File:Foam rolling.jpg", repo: "commons", license: "CC BY-SA 2.0" }]
  },
  {
    id: "stairs", name: "Stair Walking", emoji: "🪜", kind: "cardio", focus: "lower",
    duration: 15, mets: [6, 8.8], intensity: "Vigorous", aerobic: 30, strength: false,
    level: "intermediate", equipment: [],
    settings: ["nearby"], tags: ["outdoors", "quick", "challenging", "no-equipment"], grad: ["#e7ddd3", "#d7c5b5"],
    desc: "Walk stairs at a controlled pace, using the handrail and taking level-ground recovery breaks. Stop before your steps become unsteady.",
    benefit: "A short, vigorous option when time is limited and stairs are safely available.",
    youtube: "15 minute beginner stair walking workout low impact", maps: "public stairs or stadium steps near me", venue: "Public stairs or stadium",
    wiki: "Stair climbing", imageQuery: "stair climbing exercise workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Azrieli_Stairs_Race1.JPG/500px-Azrieli_Stairs_Race1.JPG", file: "File:Azrieli Stairs Race1.JPG", repo: "commons", license: "CC BY-SA 3.0" }]
  },
  {
    id: "casual-sport", name: "Casual Court Sport", emoji: "🏀", kind: "cardio", focus: "full",
    duration: 30, mets: [5, 8], intensity: "Moderate–vigorous", aerobic: 35, strength: false,
    level: "beginner", equipment: ["sports-gear"],
    settings: ["nearby"], tags: ["outdoors", "fun", "social"], grad: ["#e7e0d4", "#d8cbb7"],
    desc: "Shoot hoops, rally a tennis ball, kick a football, or play another familiar activity at a recreational pace.",
    benefit: "Play can supply meaningful aerobic movement without making exercise feel like a formal session.",
    youtube: "beginner sports warm up routine", maps: "public sports court near me", venue: "Sports court",
    wiki: "Basketball", imageQuery: "recreational court sport exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Sandy_pickle_sand_pickleball.jpg/500px-Sandy_pickle_sand_pickleball.jpg", file: "File:Sandy pickle sand pickleball.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "low-impact-cardio", name: "Low-Impact Cardio", emoji: "🚶", kind: "cardio", focus: "full",
    duration: 20, mets: [3.5, 5.5], intensity: "Moderate", aerobic: 20, strength: false,
    level: "beginner", equipment: [],
    settings: ["home"], tags: ["quick", "no-equipment", "low-impact"], grad: ["#dce5e6", "#c8d7d9"],
    desc: "Combine marching, step-touches, knee lifts, and controlled reaches without jumping. Keep enough breath to speak in short sentences.",
    benefit: "A compact aerobic session that works in a small space and keeps impact manageable.",
    youtube: "20 minute beginner low impact cardio workout no jumping", maps: "", venue: "",
    wiki: "Aerobic exercise", imageQuery: "low impact aerobic exercise workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Aerobics_class.jpg/500px-Aerobics_class.jpg", file: "File:Aerobics class.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "shadow-boxing", name: "Shadow Boxing", emoji: "🥊", kind: "cardio", focus: "full",
    duration: 20, mets: [5, 7.8], intensity: "Moderate–vigorous", aerobic: 25, strength: false,
    level: "intermediate", equipment: [],
    settings: ["home"], tags: ["quick", "no-equipment", "challenging"], grad: ["#e6dad5", "#d5c4bc"],
    desc: "Use light, controlled combinations with relaxed shoulders and steady footwork. Keep plenty of space around you and avoid snapping the joints straight.",
    benefit: "An equipment-free way to mix coordination, footwork, and aerobic effort at home.",
    youtube: "20 minute beginner shadow boxing workout no equipment", maps: "", venue: "",
    wiki: "Shadowboxing", imageQuery: "shadow boxing exercise workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Photos_taken_at_Zebra_Boxing_Club_on_20th_September_2025_15.jpg/500px-Photos_taken_at_Zebra_Boxing_Club_on_20th_September_2025_15.jpg", file: "File:Photos taken at Zebra Boxing Club on 20th September 2025 15.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "chair-strength", name: "Chair Strength Circuit", emoji: "🪑", kind: "strength", focus: "full",
    duration: 20, mets: [2.8, 4], intensity: "Light–moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["chair"],
    settings: ["home"], tags: ["gentle", "no-equipment", "low-impact"], grad: ["#e3e1d7", "#d2cdbd"],
    desc: "Use a stable chair for controlled sit-to-stands, supported calf raises, wall push-ups, and seated knee extensions.",
    benefit: "A supported strength option that trains useful everyday movement patterns without floor exercises.",
    youtube: "20 minute beginner chair strength workout full body", maps: "", venue: "",
    wiki: "Strength training", imageQuery: "chair strength exercise sit to stand",
    noPhoto: true
  },
  {
    id: "glute-legs", name: "Glutes & Legs", emoji: "🦵", kind: "strength", focus: "lower",
    duration: 25, mets: [3.5, 5.5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["mat"],
    settings: ["home"], tags: ["no-equipment"], grad: ["#e5dfd4", "#d4c8b7"],
    desc: "Rotate through controlled squats or sit-to-stands, glute bridges, reverse lunges or supported split squats, and calf raises.",
    benefit: "A simple lower-body session using familiar patterns and very little space.",
    youtube: "25 minute beginner glutes legs workout at home no equipment", maps: "", venue: "",
    wiki: "Lunge (exercise)", imageQuery: "bodyweight squat lunge exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/28/TRX_lunge_Exercise.jpg/500px-TRX_lunge_Exercise.jpg", file: "File:TRX lunge Exercise.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "treadmill-intervals", name: "Treadmill Intervals", emoji: "🏃", kind: "cardio", focus: "lower",
    duration: 25, mets: [5, 8], intensity: "Moderate–vigorous", aerobic: 35, strength: false,
    level: "beginner", equipment: ["treadmill"],
    settings: ["nearby"], tags: ["gym", "challenging"], grad: ["#dce2e4", "#c8d2d5"],
    desc: "Alternate brisk walking or easy jogging with slower recovery periods. Use a pace you can control without holding the rails.",
    benefit: "The treadmill makes pace and recovery easy to adjust while adding meaningful aerobic work.",
    youtube: "25 minute beginner treadmill interval workout", maps: "gym with treadmills near me", venue: "Gym with treadmills",
    wiki: "Treadmill", imageQuery: "treadmill running gym exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Fit_young_man_caucasian_running_on_machine_treadmill_workout_in_gym.jpg/500px-Fit_young_man_caucasian_running_on_machine_treadmill_workout_in_gym.jpg", file: "File:Fit young man caucasian running on machine treadmill workout in gym.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "rowing-machine", name: "Rowing Machine", emoji: "🚣", kind: "cardio", focus: "full",
    duration: 20, mets: [5, 7], intensity: "Moderate–vigorous", aerobic: 25, strength: false,
    level: "beginner", equipment: ["rower"],
    settings: ["nearby"], tags: ["gym", "low-impact"], grad: ["#d9e3e2", "#c3d3d1"],
    desc: "Use a comfortable resistance and a steady sequence: legs, body, arms on the drive; arms, body, legs on the return.",
    benefit: "Indoor rowing combines aerobic work with a coordinated full-body movement and relatively low impact.",
    youtube: "20 minute beginner rowing machine workout technique", maps: "gym with rowing machines near me", venue: "Gym with rowing machines",
    wiki: "Indoor rower", imageQuery: "indoor rowing machine exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/Rowing_Machines.jpg/500px-Rowing_Machines.jpg", file: "File:Rowing Machines.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "elliptical", name: "Elliptical Session", emoji: "🚶", kind: "cardio", focus: "full",
    duration: 30, mets: [4.5, 6.5], intensity: "Moderate", aerobic: 30, strength: false,
    level: "beginner", equipment: ["elliptical"],
    settings: ["nearby"], tags: ["gym", "low-impact", "steady"], grad: ["#dce3df", "#c8d3cc"],
    desc: "Set a light-to-moderate resistance, stand tall, and use a pace that raises your breathing without making the motion choppy.",
    benefit: "A steady aerobic option with less impact than running and an easy-to-adjust workload.",
    youtube: "30 minute beginner elliptical workout", maps: "gym with elliptical machines near me", venue: "Gym with ellipticals",
    wiki: "Elliptical trainer", imageQuery: "elliptical trainer gym exercise",
    noPhoto: true
  },
  {
    id: "stair-climber", name: "Stair-Climber Session", emoji: "🧗", kind: "cardio", focus: "lower",
    duration: 20, mets: [6, 9], intensity: "Vigorous", aerobic: 40, strength: false,
    level: "intermediate", equipment: ["stair-climber"],
    settings: ["nearby"], tags: ["gym", "challenging"], grad: ["#e6dcd4", "#d4c5b9"],
    desc: "Choose a speed that lets you step steadily without leaning on the handles. Take a slower interval whenever your footing gets less precise.",
    benefit: "A time-efficient aerobic workout that places extra demand on the lower body.",
    youtube: "20 minute beginner stair climber workout", maps: "gym with stair climber machines near me", venue: "Gym with stair climbers",
    wiki: "Stair climbing", imageQuery: "stair climber machine gym exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/August_Samurai_Challenge-_Fuji_Climb_%289288172%29.jpg/500px-August_Samurai_Challenge-_Fuji_Climb_%289288172%29.jpg", file: "File:August Samurai Challenge- Fuji Climb (9288172).jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "indoor-cycle", name: "Indoor Cycling", emoji: "🚴", kind: "cardio", focus: "lower",
    duration: 30, mets: [5.5, 8.5], intensity: "Moderate–vigorous", aerobic: 40, strength: false,
    level: "beginner", equipment: ["stationary-bike"],
    settings: ["nearby"], tags: ["gym", "class", "low-impact"], grad: ["#d9e2e6", "#c2d1d8"],
    desc: "Adjust the bike so the pedal stroke feels comfortable, then alternate steady riding with a few short, manageable pickups.",
    benefit: "Indoor cycling supplies adjustable aerobic work without depending on weather or road conditions.",
    youtube: "30 minute beginner indoor cycling workout", maps: "indoor cycling studio or spin class near me", venue: "Cycling studio",
    wiki: "Stationary bicycle", imageQuery: "indoor cycling stationary bike exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/USMC-091103-M-5728E-162.jpg/500px-USMC-091103-M-5728E-162.jpg", file: "File:USMC-091103-M-5728E-162.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "functional-circuit", name: "Functional Gym Circuit", emoji: "🏋️", kind: "strength", focus: "full",
    duration: 35, mets: [4, 7], intensity: "Moderate–vigorous", aerobic: 15, strength: true,
    level: "intermediate", equipment: ["gym"],
    settings: ["nearby"], tags: ["gym", "class"], grad: ["#e2ddd8", "#d0c6bd"],
    desc: "Cycle through familiar cable, dumbbell, bodyweight, and cardio-station movements with comfortable rests and controlled technique.",
    benefit: "A varied session can train major muscle groups while keeping the pace engaging.",
    youtube: "35 minute beginner functional gym circuit workout", maps: "gym with functional training area near me", venue: "Functional training gym",
    wiki: "Circuit training", imageQuery: "functional circuit training gym exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Kettlebell_workout.jpg/500px-Kettlebell_workout.jpg", file: "File:Kettlebell workout.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },

  /* ---- At-home cardio ---- */
  {
    id: "hiit-bodyweight", name: "Bodyweight HIIT", emoji: "🔥", kind: "cardio", focus: "full",
    duration: 15, mets: [6, 9], intensity: "Vigorous", aerobic: 30, strength: false,
    level: "intermediate", equipment: [],
    settings: ["home"], tags: ["quick", "no-equipment", "challenging"], grad: ["#e8dad2", "#d9c1b4"],
    desc: "Alternate short bursts of hard effort with real recovery: squats, fast steps, and controlled floor work. Keep the work intervals honest and the rests long enough to repeat them.",
    benefit: "Vigorous minutes count double toward weekly aerobic guidance, so a short session still does meaningful work.",
    youtube: "15 minute beginner friendly HIIT workout no equipment", maps: "", venue: "",
    wiki: "High-intensity interval training", imageQuery: "high intensity interval training workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/CrossFit_Open_14.5_IMG_1161.jpg/500px-CrossFit_Open_14.5_IMG_1161.jpg", file: "File:CrossFit Open 14.5 IMG 1161.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "step-cardio", name: "Step-Up Cardio", emoji: "🪜", kind: "cardio", focus: "lower",
    duration: 15, mets: [4, 6], intensity: "Moderate", aerobic: 15, strength: false,
    level: "beginner", equipment: ["chair"],
    settings: ["home"], tags: ["quick", "low-impact"], grad: ["#dfe3d9", "#cbd3c2"],
    desc: "Step up and down from a low, stable surface at a steady rhythm, leading with alternate legs. Use a height you can control without pushing off the floor.",
    benefit: "A rhythmic aerobic option that needs almost no space and stays gentle on the joints.",
    youtube: "15 minute beginner step aerobics workout at home", maps: "", venue: "",
    wiki: "Aerobics", imageQuery: "step aerobics exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Sustainment_Soldiers_step_it_up_DVIDS102797.jpg/500px-Sustainment_Soldiers_step_it_up_DVIDS102797.jpg", file: "File:Sustainment Soldiers step it up DVIDS102797.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "cardio-kickboxing", name: "Cardio Kickboxing", emoji: "🥋", kind: "cardio", focus: "full",
    duration: 30, mets: [5.5, 8.5], intensity: "Moderate–vigorous", aerobic: 45, strength: false,
    level: "intermediate", equipment: [],
    settings: ["home"], tags: ["no-equipment", "challenging", "longer", "fun"], grad: ["#e4d8d9", "#d3c1c3"],
    desc: "String together punches, knees, and controlled kicks with steady footwork. Keep joints soft rather than snapping them straight, and give yourself room on all sides.",
    benefit: "A longer aerobic session that holds attention through coordination rather than repetition.",
    youtube: "30 minute beginner cardio kickboxing workout no equipment", maps: "", venue: "",
    wiki: "Kickboxing", imageQuery: "cardio kickboxing fitness workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/US_Navy_040329-N-9296W-004_Lt._Dave_Merrifield_and_other_students_enjoy_a_kickboxing_workout_from_instructor_Laura_Galloway_in_the_Fit_Zone_Gym_aboard_Naval_Support_Activity_Naples%2C_Italy.jpg/500px-thumbnail.jpg", file: "File:US Navy 040329-N-9296W-004 Lt. Dave Merrifield and other students enjoy a kickboxing workout from instructor Laura Galloway in the Fit Zone Gym aboard Naval Support Activity Naples, Italy.jpg", repo: "commons", license: "Public domain" }]
  },

  /* ---- At-home strength ---- */
  {
    id: "dumbbell-full", name: "Dumbbell Full-Body", emoji: "🏋️", kind: "strength", focus: "full",
    duration: 35, mets: [3.5, 6], intensity: "Moderate", aerobic: 0, strength: true,
    level: "intermediate", equipment: ["dumbbells"],
    settings: ["home"], tags: ["longer"], grad: ["#dfdcd6", "#cdc7bd"],
    desc: "Work through goblet squats, rows, presses, hinges, and carries with a weight you can control for every repetition. Rest fully between sets.",
    benefit: "One pair of dumbbells covers the major movement patterns without a gym membership.",
    youtube: "35 minute dumbbell full body strength workout at home", maps: "", venue: "",
    wiki: "Dumbbell", imageQuery: "dumbbell full body strength workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Personal_training_instruction_for_Bench_press.jpg/500px-Personal_training_instruction_for_Bench_press.jpg", file: "File:Personal training instruction for Bench press.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "band-push-pull", name: "Band Push & Pull", emoji: "➰", kind: "strength", focus: "upper",
    duration: 30, mets: [3.5, 5.5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "intermediate", equipment: ["bands"],
    settings: ["home"], tags: ["longer"], grad: ["#e3dae0", "#d2c4cc"],
    desc: "Pair a pushing movement with a pulling one throughout: chest presses with rows, overhead presses with pull-aparts. Anchor the band securely and check it for wear first.",
    benefit: "Balancing pushing and pulling keeps shoulder work even, which matters more as sessions get longer.",
    youtube: "30 minute resistance band upper body push pull workout", maps: "", venue: "",
    wiki: "Push-up", imageQuery: "resistance band row and press exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/U.S._Army_Spc._David_Arriba%2C_a_geospatial_engineer_assigned_to_Headquarters_and_Headquarters_Troop%2C_1st_Brigade_Combat_Team%2C_1st_Cavalry_Division%2C_demonstrates_how_to_conduct_a_diagonal_shoulder_exercise_using_130612-A-EO505-011.jpg/500px-thumbnail.jpg", file: "File:U.S. Army Spc. David Arriba, a geospatial engineer assigned to Headquarters and Headquarters Troop, 1st Brigade Combat Team, 1st Cavalry Division, demonstrates how to conduct a diagonal shoulder exercise using 130612-A-EO505-011.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "quick-strength", name: "10-Minute Strength Snack", emoji: "⚡", kind: "strength", focus: "full",
    duration: 10, mets: [3.5, 5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: [],
    settings: ["home"], tags: ["quick", "no-equipment"], grad: ["#e4e0d5", "#d3ccb9"],
    desc: "One round each of squats, push-ups at whatever angle suits you, hip hinges, and a plank. Move deliberately and stop each set with something left in reserve.",
    benefit: "Short and complete beats long and skipped; this still touches every major muscle group.",
    youtube: "10 minute full body strength workout no equipment beginner", maps: "", venue: "",
    wiki: "Physical fitness", imageQuery: "bodyweight strength exercise at home",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/49/Girl_doing_push-ups.jpg/500px-Girl_doing_push-ups.jpg", file: "File:Girl doing push-ups.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "isometric-holds", name: "Isometric Holds", emoji: "⏳", kind: "strength", focus: "full",
    duration: 15, mets: [3, 4.5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["mat"],
    settings: ["home"], tags: ["quick", "gentle", "low-impact"], grad: ["#e1ded9", "#cfc9c1"],
    desc: "Hold positions instead of repeating them: wall sits, planks, glute bridges, and a supported side hold. Breathe normally throughout and come out of a hold before it starts shaking.",
    benefit: "Holding a position builds strength with very little movement, which suits small spaces and sensitive joints.",
    youtube: "15 minute isometric full body workout beginner", maps: "", venue: "",
    wiki: "Isometric exercise", imageQuery: "isometric plank wall sit exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Medicine_Ball_Plank.jpg/500px-Medicine_Ball_Plank.jpg", file: "File:Medicine Ball Plank.jpg", repo: "commons", license: "CC BY-SA 3.0" }]
  },

  /* ---- At-home core ---- */
  {
    id: "standing-core", name: "Standing Core", emoji: "🧍", kind: "strength", focus: "core",
    duration: 15, mets: [3, 4.5], intensity: "Moderate", aerobic: 0, strength: false,
    level: "beginner", equipment: [],
    settings: ["home"], tags: ["quick", "no-equipment"], grad: ["#e0e2da", "#ccd0c4"],
    desc: "Train the trunk upright: slow marches, controlled reaches and rotations, side bends, and anti-rotation holds. Nothing here needs a floor or a mat.",
    benefit: "A core option for anyone who would rather not get down on the floor, or has no space to.",
    youtube: "15 minute standing core workout no equipment beginner", maps: "", venue: "",
    wiki: "Abdominal exercise", imageQuery: "standing core exercise workout",
    noPhoto: true
  },
  {
    id: "core-circuit", name: "Core Circuit", emoji: "🧱", kind: "strength", focus: "core",
    duration: 20, mets: [3.5, 5], intensity: "Moderate", aerobic: 0, strength: false,
    level: "intermediate", equipment: ["mat"],
    settings: ["home"], tags: ["challenging"], grad: ["#ded9d3", "#cac2b8"],
    desc: "Move through hollow holds, side planks with reach, bird dogs, and slow leg lowers with short rests. Reduce the range before reducing the control.",
    benefit: "A longer, harder core session for when the basic stability work has stopped feeling like much.",
    youtube: "20 minute intermediate core circuit workout at home", maps: "", venue: "",
    wiki: "Core stability", imageQuery: "core circuit plank exercise workout",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Woman_doing_push-up_on_yogi_mat_in_the_forest_with_sunset_background_-_51525476019.jpg/500px-Woman_doing_push-up_on_yogi_mat_in_the_forest_with_sunset_background_-_51525476019.jpg", file: "File:Woman doing push-up on yogi mat in the forest with sunset background - 51525476019.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "seated-core", name: "Seated Core", emoji: "🪑", kind: "strength", focus: "core",
    duration: 15, mets: [2.5, 4], intensity: "Light–moderate", aerobic: 0, strength: false,
    level: "beginner", equipment: ["chair"],
    settings: ["home"], tags: ["quick", "gentle", "low-impact"], grad: ["#e4e1d8", "#d1ccbe"],
    desc: "Sit tall away from the backrest and work through seated marches, gentle rotations, side reaches, and knee lifts. Keep the chair stable and both feet able to reach the floor.",
    benefit: "Useful trunk work from a chair, which makes it available on days when standing or floor work is not.",
    youtube: "15 minute seated core workout for beginners", maps: "", venue: "",
    wiki: "Abdominal exercise", imageQuery: "seated chair core exercise",
    noPhoto: true
  },

  /* ---- At-home mobility and recovery ---- */
  {
    id: "deep-stretch", name: "Deep Stretch", emoji: "🌙", kind: "recovery", focus: "full",
    duration: 25, mets: [2.3, 3], intensity: "Light", aerobic: 0, strength: false,
    level: "beginner", equipment: ["mat"],
    settings: ["home"], tags: ["gentle", "low-impact"], grad: ["#dee2e7", "#c9cfd9"],
    desc: "Hold comfortable stretches for the hips, hamstrings, chest, and back for a slow count each, using cushions or a wall for support. Stretch to mild tension, never to pain.",
    benefit: "A longer, unhurried session for the end of a demanding day or the day after one.",
    youtube: "25 minute full body deep stretch routine beginner", maps: "", venue: "",
    wiki: "Flexibility (anatomy)", imageQuery: "full body stretching flexibility exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Pilates-hamstring-stretch.jpg/500px-Pilates-hamstring-stretch.jpg", file: "File:Pilates-hamstring-stretch.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "tai-chi", name: "Tai Chi", emoji: "☯️", kind: "mobility", focus: "full",
    duration: 30, mets: [2.5, 4], intensity: "Light–moderate", aerobic: 15, strength: false,
    level: "beginner", equipment: [],
    settings: ["home", "nearby"], tags: ["class", "gentle", "no-equipment", "longer"], grad: ["#dde4e0", "#c8d5cf"],
    desc: "Follow a short sequence of slow, continuous weight shifts and arm movements, keeping the knees soft and the breathing unhurried. Learning the order matters more than depth.",
    benefit: "Slow weight-shifting practice supports balance and coordination, and it stays approachable at any age.",
    youtube: "30 minute tai chi for beginners full routine", maps: "tai chi class near me", venue: "Park or community centre",
    wiki: "Tai chi", imageQuery: "tai chi exercise practice outdoors",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Tai_Chi_in_a_park.JPG/500px-Tai_Chi_in_a_park.JPG", file: "File:Tai Chi in a park.JPG", repo: "commons", license: "CC0" }]
  },
  {
    id: "yoga-strong", name: "Stronger Yoga Flow", emoji: "🧘", kind: "mobility", focus: "full",
    duration: 30, mets: [3, 4.5], intensity: "Moderate", aerobic: 0, strength: false,
    level: "intermediate", equipment: ["mat"],
    settings: ["home", "nearby"], tags: ["class", "challenging", "longer"], grad: ["#e0dde7", "#ccc7d9"],
    desc: "A continuous flow with longer holds in standing poses, planks, and balances. Step rather than jump between poses, and rest in a neutral position whenever you need to.",
    benefit: "Keeps the mobility benefit of yoga while asking enough of the muscles to feel like a session.",
    youtube: "30 minute intermediate vinyasa yoga flow", maps: "vinyasa yoga studio near me", venue: "Yoga studio",
    wiki: "Yoga as exercise", imageQuery: "vinyasa yoga flow exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Warriors_posed_to_break_Yoga_record_at_Al_Udeid_Air_Base_150711-F-BN304-118.jpg/500px-Warriors_posed_to_break_Yoga_record_at_Al_Udeid_Air_Base_150711-F-BN304-118.jpg", file: "File:Warriors posed to break Yoga record at Al Udeid Air Base 150711-F-BN304-118.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "barre", name: "Barre Workout", emoji: "🩰", kind: "strength", focus: "lower",
    duration: 45, mets: [3.5, 5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "intermediate", equipment: ["chair"],
    settings: ["home", "nearby"], tags: ["class", "challenging", "longer"], grad: ["#e6dce0", "#d5c4ca"],
    desc: "Small, repeated movements at a chair back or barre: pliés, leg lifts, and pulses held until the muscle genuinely fatigues, finishing with core and stretching.",
    benefit: "High-repetition, low-load work that reaches the smaller supporting muscles a heavier session can miss.",
    youtube: "45 minute barre workout at home chair", maps: "barre studio near me", venue: "Barre studio",
    wiki: "Barre (exercise)", imageQuery: "barre fitness class exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/20150612-DR7_9025-sw_%282%29.jpg/500px-20150612-DR7_9025-sw_%282%29.jpg", file: "File:20150612-DR7 9025-sw (2).jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },

  /* ---- Nearby: water, courts, studios ---- */
  {
    id: "water-aerobics", name: "Water Aerobics", emoji: "🌊", kind: "cardio", focus: "full",
    duration: 45, mets: [4, 6], intensity: "Moderate", aerobic: 45, strength: false,
    level: "beginner", equipment: ["pool"],
    settings: ["nearby"], tags: ["pool", "class", "low-impact", "longer", "social"], grad: ["#d8e4e9", "#c0d4dd"],
    desc: "A class in chest-deep water using the water itself as resistance for marches, kicks, and arm work. Swimming ability is not required.",
    benefit: "The water carries most of your weight, so a full session stays easy on the joints.",
    youtube: "45 minute water aerobics class beginner", maps: "water aerobics class near me", venue: "Pool with classes",
    wiki: "Water aerobics", imageQuery: "water aerobics exercise class pool",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/44/USMC-060719-M-3006J-004.jpg/500px-USMC-060719-M-3006J-004.jpg", file: "File:USMC-060719-M-3006J-004.jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "water-walk", name: "Water Walking", emoji: "🚶", kind: "cardio", focus: "lower",
    duration: 30, mets: [3, 4.5], intensity: "Moderate", aerobic: 30, strength: false,
    level: "beginner", equipment: ["pool"],
    settings: ["nearby"], tags: ["pool", "low-impact", "gentle", "steady"], grad: ["#dbe6e6", "#c4d8d8"],
    desc: "Walk lengths in waist- to chest-deep water, forwards and sideways, letting the resistance set the effort. Hold the wall or lane rope whenever you want steadier footing.",
    benefit: "About the gentlest way to accumulate aerobic minutes, and a common choice while easing back into activity.",
    youtube: "30 minute water walking pool workout beginner", maps: "warm water therapy pool near me", venue: "Warm-water pool",
    wiki: "Water aerobics", imageQuery: "water walking pool exercise therapy",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/PD_pool_ex%27s.jpg/500px-PD_pool_ex%27s.jpg", file: "File:PD pool ex's.jpg", repo: "commons", license: "CC BY-SA 4.0" }]
  },
  {
    id: "indoor-climbing", name: "Indoor Climbing", emoji: "🧗", kind: "strength", focus: "full",
    duration: 60, mets: [5, 8], intensity: "Moderate–vigorous", aerobic: 40, strength: true,
    level: "intermediate", equipment: ["gym"],
    settings: ["nearby"], tags: ["gym", "challenging", "fun", "social", "longer"], grad: ["#e5ded6", "#d3c7bb"],
    desc: "Work easy routes at a gym that provides instruction and equipment. Expect to rest more than you climb, and take the introductory session before going alone.",
    benefit: "Full-body pulling strength combined with problem-solving, which makes a long session pass quickly.",
    youtube: "indoor climbing for complete beginners first session", maps: "indoor climbing gym near me", venue: "Climbing gym",
    wiki: "Rock climbing", imageQuery: "indoor climbing gym bouldering exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/ff/Man_climbing_in_bouldering_gym.jpg/500px-Man_climbing_in_bouldering_gym.jpg", file: "File:Man climbing in bouldering gym.jpg", repo: "commons", license: "CC0" }]
  },
  {
    id: "martial-arts", name: "Martial Arts Class", emoji: "🥋", kind: "cardio", focus: "full",
    duration: 60, mets: [5, 8], intensity: "Moderate–vigorous", aerobic: 70, strength: false,
    level: "beginner", equipment: [],
    settings: ["nearby"], tags: ["class", "social", "challenging", "longer"], grad: ["#e2ddd6", "#cfc6bb"],
    desc: "A beginner class in karate, judo, taekwondo, or similar. Structured warm-up, drills, and practice, with the intensity set by the instructor rather than by you.",
    benefit: "Turns exercise into skill practice, and a fixed class time is easier to keep than an open-ended plan.",
    youtube: "what to expect first beginner martial arts class", maps: "beginner martial arts class near me", venue: "Martial arts studio",
    wiki: "Martial arts", imageQuery: "martial arts training class exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/International_Martial_Arts_and_Self_Defense_Class_%285874919%29.jpg/500px-International_Martial_Arts_and_Self_Defense_Class_%285874919%29.jpg", file: "File:International Martial Arts and Self Defense Class (5874919).jpg", repo: "commons", license: "Public domain" }]
  },
  {
    id: "group-run", name: "Group Run", emoji: "🏃", kind: "cardio", focus: "lower",
    duration: 40, mets: [7, 10], intensity: "Vigorous", aerobic: 70, strength: false,
    level: "intermediate", equipment: [],
    settings: ["nearby"], tags: ["outdoors", "social", "challenging", "longer"], grad: ["#e6ded4", "#d5c8b7"],
    desc: "Run a familiar route at conversational pace with a club or a friend. Most groups post a pace per session, so pick one you could hold comfortably on your own.",
    benefit: "Vigorous aerobic minutes count double, and running with other people makes the pace and the turnout easier to keep.",
    youtube: "beginner group run pacing and warm up", maps: "running club or track near me", venue: "Track or running route",
    wiki: "Running", imageQuery: "group running exercise outdoors",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Running_group%2C_Mullaghmore_-_geograph.org.uk_-_6622883.jpg/500px-Running_group%2C_Mullaghmore_-_geograph.org.uk_-_6622883.jpg", file: "File:Running group, Mullaghmore - geograph.org.uk - 6622883.jpg", repo: "commons", license: "CC BY-SA 2.0" }]
  },
  {
    id: "boxing-gym", name: "Boxing Gym Session", emoji: "🥊", kind: "cardio", focus: "full",
    duration: 45, mets: [5.5, 8], intensity: "Moderate–vigorous", aerobic: 60, strength: false,
    level: "intermediate", equipment: ["gym"],
    settings: ["nearby"], tags: ["gym", "class", "challenging", "longer"], grad: ["#e5d9d6", "#d4c2bd"],
    desc: "Rounds on the bag and pads with skipping and footwork between them. Fitness-only classes involve no sparring; wrap your hands and let the coach check your form early.",
    benefit: "Round-based structure builds in the rest intervals, which keeps a long session sustainable.",
    youtube: "beginner boxing gym workout first class", maps: "boxing gym near me", venue: "Boxing gym",
    wiki: "Boxing", imageQuery: "boxing training heavy bag exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/51/Fighter_Rosalia_Calla_training_with_Manny_Sobral.jpg/500px-Fighter_Rosalia_Calla_training_with_Manny_Sobral.jpg", file: "File:Fighter Rosalia Calla training with Manny Sobral.jpg", repo: "commons", license: "CC BY 2.0" }]
  },

  /* ---- Filling out the band, dumbbell, and chair shelves. Owning one
     piece of kit shouldn't leave you with two options. ---- */
  {
    id: "band-lower", name: "Band Lower Body", emoji: "🦵", kind: "strength", focus: "lower",
    duration: 20, mets: [3.5, 5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["bands"],
    settings: ["home"], tags: [], grad: ["#dfe2d8", "#cbd1c1"],
    desc: "Loop the band above the knees or under both feet for squats, side steps, glute bridges, and standing leg lifts. Keep tension on the band the whole way through each repetition.",
    benefit: "Bands add resistance exactly where bodyweight leg work runs out of challenge, especially at the hips.",
    youtube: "20 minute resistance band leg and glute workout beginner", maps: "", venue: "",
    wiki: "Resistance band", imageQuery: "resistance band leg glute exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Attractive_young_blonde_woman_have_exercise_with_tape_in_the_gym.jpg/500px-Attractive_young_blonde_woman_have_exercise_with_tape_in_the_gym.jpg", file: "File:Attractive young blonde woman have exercise with tape in the gym.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "band-quick", name: "10-Minute Band Circuit", emoji: "⏱️", kind: "strength", focus: "full",
    duration: 10, mets: [3.5, 5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["bands"],
    settings: ["home"], tags: ["quick"], grad: ["#e3ded7", "#d1c9bf"],
    desc: "One continuous round: squats, rows, presses, and pull-aparts, moving between them without putting the band down.",
    benefit: "A single band and ten minutes still covers every major movement pattern.",
    youtube: "10 minute full body resistance band circuit beginner", maps: "", venue: "",
    wiki: "Resistance band", imageQuery: "resistance band full body circuit exercise",
    noPhoto: true
  },
  {
    id: "band-core", name: "Band Anti-Rotation Core", emoji: "🌀", kind: "strength", focus: "core",
    duration: 15, mets: [3, 4.5], intensity: "Moderate", aerobic: 0, strength: false,
    level: "intermediate", equipment: ["bands"],
    settings: ["home"], tags: ["quick"], grad: ["#e2dde3", "#cfc7d2"],
    desc: "Anchor the band at chest height and press straight out while resisting the pull to one side, then work through chops and holds. The point is the trunk not turning.",
    benefit: "Resisting rotation trains the trunk the way daily life actually loads it — carrying, reaching, twisting.",
    youtube: "15 minute resistance band core anti rotation workout", maps: "", venue: "",
    wiki: "Core stability", imageQuery: "resistance band pallof press core exercise",
    noPhoto: true
  },
  {
    id: "dumbbell-lower", name: "Dumbbell Lower Body", emoji: "🏋️‍♀️", kind: "strength", focus: "lower",
    duration: 25, mets: [3.5, 5.5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["dumbbells"],
    settings: ["home"], tags: [], grad: ["#e0ddd4", "#cdc7ba"],
    desc: "Goblet squats, split squats, hip hinges, and calf raises with one or two dumbbells. Hold a wall or chair for balance on the single-leg work.",
    benefit: "Adding load to leg work is the most direct way to keep making progress once bodyweight squats feel easy.",
    youtube: "25 minute dumbbell leg workout at home beginner", maps: "", venue: "",
    wiki: "Dumbbell", imageQuery: "dumbbell squat leg exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Woman_exercising_with_a_dumbbell_at_home_while_sitting_on_a_couch_in_a_living_room.jpg/500px-Woman_exercising_with_a_dumbbell_at_home_while_sitting_on_a_couch_in_a_living_room.jpg", file: "File:Woman exercising with a dumbbell at home while sitting on a couch in a living room.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "dumbbell-quick", name: "15-Minute Dumbbell Circuit", emoji: "⚙️", kind: "strength", focus: "full",
    duration: 15, mets: [3.5, 5.5], intensity: "Moderate", aerobic: 0, strength: true,
    level: "beginner", equipment: ["dumbbells"],
    settings: ["home"], tags: ["quick"], grad: ["#e4dfd6", "#d2cabb"],
    desc: "Three rounds of squat, row, press, and hinge with a light pair of dumbbells and short rests. Pick a weight that stays controlled in the final round.",
    benefit: "Short enough to fit anywhere, and still counts as a full strength session.",
    youtube: "15 minute full body dumbbell circuit workout at home", maps: "", venue: "",
    wiki: "Dumbbell", imageQuery: "dumbbell full body circuit exercise",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Woman_exercising_with_dumbbell_in_a_bright_living.jpg/500px-Woman_exercising_with_dumbbell_in_a_bright_living.jpg", file: "File:Woman exercising with dumbbell in a bright living.jpg", repo: "commons", license: "CC BY 2.0" }]
  },
  {
    id: "chair-yoga", name: "Chair Yoga", emoji: "🪷", kind: "mobility", focus: "full",
    duration: 20, mets: [2, 3], intensity: "Light", aerobic: 0, strength: false,
    level: "beginner", equipment: ["chair"],
    settings: ["home"], tags: ["gentle", "low-impact"], grad: ["#dfe4e2", "#cad6d3"],
    desc: "Seated and chair-supported versions of familiar poses: forward folds, twists, side stretches, and shoulder openers, each held for a few slow breaths.",
    benefit: "Keeps mobility work available on days when getting down to the floor and back up again is the obstacle.",
    youtube: "20 minute chair yoga for beginners seated", maps: "", venue: "",
    wiki: "Yoga", imageQuery: "chair yoga seated stretching exercise",
    noPhoto: true
  },
  {
    id: "pilates-flow", name: "Pilates Flow", emoji: "🌿", kind: "mobility", focus: "core",
    duration: 35, mets: [3, 4.5], intensity: "Moderate", aerobic: 0, strength: false,
    level: "intermediate", equipment: ["mat"],
    settings: ["home", "nearby"], tags: ["class", "challenging", "longer"], grad: ["#e1dee6", "#cdc8d6"],
    desc: "A longer mat sequence linking the classical exercises with control and steady breathing. Precision over speed, and modify anything that pulls at the neck or lower back.",
    benefit: "Extended practice builds the trunk endurance that short core sessions never quite reach.",
    youtube: "35 minute intermediate mat pilates flow full class", maps: "pilates studio near me", venue: "Pilates studio",
    wiki: "Pilates", imageQuery: "mat pilates exercise class",
    img: [{ src: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/91/Pilates_01.jpg/500px-Pilates_01.jpg", file: "File:Pilates 01.jpg", repo: "commons", license: "Public domain" }]
  }
];
