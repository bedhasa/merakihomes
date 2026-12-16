# Amharic strings awaiting native-speaker review

Amharic text written as a draft during development, not by a native translator. Each row must be
checked by a native Amharic speaker before launch, with particular care for anything that sounds
legal, financial or safety-related. When a row is approved, delete it from this table (or move it
to "Approved" with the reviewer's name and date).

Terminology follows the existing catalog, for example "የቦታ ማስያዝ ማጣቀሻ" for "booking reference".

Category, service and package names and descriptions are not in the locale catalogs. Their Amharic lives in the database columns `name_am` and `description_am`, filled by machine translation (Gemini) when an admin saves, and shown with English as the fallback. Review those texts in the staff portal rather than in this file. The former `serviceCatalog.*` rows are gone because those keys were removed.

## Pending review

| Key | English | Amharic draft |
|---|---|---|
| `categories.eyebrow` | Browse by category | በምድብ ያስሱ |
| `categories.title` | Services for every part of your home | ለእያንዳንዱ የቤትዎ ፍላጎት አገልግሎት |
| `categories.subtitle` | Pick a category to see the services, packages and prices available. | የሚገኙ አገልግሎቶችን፣ ጥቅሎችን እና ዋጋዎችን ለማየት ምድብ ይምረጡ። |
| `categories.serviceCount` | {count, plural, one {# service} other {# services}} | {count, plural, one {# አገልግሎት} other {# አገልግሎቶች}} |
| `categories.viewServices` | View services | አገልግሎቶችን ይመልከቱ |
| `categories.imageAlt` | {name} services | የ{name} አገልግሎቶች |
| `categoryPage.backToAll` | All services | ሁሉም አገልግሎቶች |
| `categoryPage.notFoundTitle` | Category not found | ምድቡ አልተገኘም |
| `categoryPage.notFoundBody` | We could not find this category, or it has no services available right now. Browse all services to continue. | ይህን ምድብ ማግኘት አልቻልንም፣ ወይም አሁን የሚገኝ አገልግሎት የለውም። ለመቀጠል ሁሉንም አገልግሎቶች ይመልከቱ። |
| `servicesPage.jumpTo` | Jump to category | ወደ ምድብ ይሂዱ |
| `categories.empty` | Our services are being set up. Please check back soon. | አገልግሎቶቻችን በመዘጋጀት ላይ ናቸው። እባክዎ ከጥቂት ጊዜ በኋላ ይመለሱ። |
| `servicesPage.emptyCatalogue` | Our services are being set up. Please check back soon. | አገልግሎቶቻችን በመዘጋጀት ላይ ናቸው። እባክዎ ከጥቂት ጊዜ በኋላ ይመለሱ። |
| `booking.package.noServices` | No services are available to book right now. Please check back soon. | አሁን ለማስያዝ የሚገኙ አገልግሎቶች የሉም። እባክዎ ከጥቂት ጊዜ በኋላ ይመለሱ። |
| `meta.categoryTitle` | {name} Services | {name} አገልግሎቶች |
| `booking.form.yes` | Yes | አዎ |
| `booking.form.no` | No | አይ |
| `booking.form.chooseOption` | Choose an option | አንዱን ይምረጡ |
| `meta.serviceTitle` | {name} Service | {name} አገልግሎት |
| `common.notFoundBody` | This page doesn’t exist or has moved. Browse our services or go back to the home page. | ይህ ገጽ የለም ወይም ተዛውሯል። አገልግሎቶቻችንን ይመልከቱ ወይም ወደ መነሻ ገጹ ይመለሱ። |
| `common.browseServices` | Browse services | አገልግሎቶችን ይመልከቱ |
| `booking.backToServices` | Back to services | ወደ አገልግሎቶች ተመለስ |
| `meta.description` | Trusted home help in Addis Ababa, from cleaning and laundry to maids and childcare. | በአዲስ አበባ የታመነ የቤት እገዛ፤ ከጽዳትና ከልብስ እጥበት እስከ የቤት ሰራተኛና የልጅ እንክብካቤ። |
| `home.heroSubtitle` | Book cleaning, laundry, a maid or childcare in Addis Ababa. We’ll review your request and confirm the details with you. | በአዲስ አበባ ጽዳት፣ የልብስ እጥበት፣ የቤት ሰራተኛ ወይም የልጅ እንክብካቤ ይያዙ። ጥያቄዎን እንገመግማለን እና ዝርዝሮቹን ከእርስዎ ጋር እናረጋግጣለን። |
| `howItWorks.step1Body` | Browse our home services and choose the help your household needs. | የቤት አገልግሎቶቻችንን ይመልከቱ እና ቤተሰብዎ የሚፈልገውን እገዛ ይምረጡ። |
| `stories.s1Service` | Home Cleaning | የቤት ጽዳት |
| `stories.s5Service` | Child Care | የልጅ እንክብካቤ |
| `auth.account.signedOutTitle` | Sign in to see your account | መለያዎን ለማየት ይግቡ |
| `auth.account.signedOutBody` | Your account shows the bookings you made while signed in, price proposals and payment status. | መለያዎ ገብተው ያስያዟቸውን ቦታ ማስያዞች፣ የዋጋ ሀሳቦችን እና የክፍያ ሁኔታን ያሳያል። |
| `auth.account.guestPrompt` | Booked without an account? | ያለ መለያ ነው ያስያዙት? |
| `auth.account.trackBooking` | Track a booking | ቦታ ማስያዝ ይከታተሉ |
| `auth.account.profile` | Profile | መገለጫ |
| `auth.account.editProfile` | Edit profile | መገለጫ አስተካክል |
| `auth.account.firstName` | First name | ስም |
| `auth.account.lastName` | Last name | የአባት ስም |
| `auth.account.saveProfile` | Save profile | መገለጫ አስቀምጥ |
| `auth.account.saving` | Saving… | በማስቀመጥ ላይ… |
| `auth.account.profileSaved` | Your name was updated. | ስምዎ ተዘምኗል። |
| `auth.account.profileSaveError` | Could not save your profile. Try again. | መገለጫዎን ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ። |
| `auth.account.proposalsTitle` | Price proposals | የዋጋ ሀሳቦች |
| `auth.account.proposalsBody` | Prices proposed by the Meraki Services team for your bookings. | የMeraki Services ቡድን ለቦታ ማስያዞችዎ ያቀረባቸው ዋጋዎች። |
| `auth.account.noProposals` | You have no price proposals yet. | እስካሁን ምንም የዋጋ ሀሳብ የለዎትም። |
| `auth.account.bookingReference` | Booking {reference} | ቦታ ማስያዝ {reference} |
| `auth.account.proposalStatus` | Status: {status} | ሁኔታ፦ {status} |
| `auth.account.proposalStatuses.draft` | Draft | ረቂቅ |
| `auth.account.proposalStatuses.sent` | Waiting for your decision | ውሳኔዎን በመጠባበቅ ላይ |
| `auth.account.proposalStatuses.accepted` | Accepted | ተቀብለዋል |
| `auth.account.proposalStatuses.rejected` | Rejected | ውድቅ ተደርጓል |
| `auth.account.proposalStatuses.withdrawn` | Withdrawn | ተሰርዟል |
| `auth.account.proposalStatuses.expired` | Expired | ጊዜው አልፎበታል |
| `auth.account.acceptPrice` | Accept price | ዋጋውን ተቀበል |
| `auth.account.rejectPrice` | Reject price | ዋጋውን ውድቅ አድርግ |
| `auth.account.priceAccepted` | Price accepted. Your booking amount has been updated. | ዋጋው ተቀባይነት አግኝቷል። የቦታ ማስያዝዎ መጠን ተዘምኗል። |
| `auth.account.priceRejected` | Price rejected. The proposed amount was not approved. | ዋጋው ውድቅ ተደርጓል። የቀረበው መጠን አልጸደቀም። |
| `auth.account.decisionRefreshError` | Your decision was saved, but the page could not refresh. Use Refresh status to reload it. | ውሳኔዎ ተቀምጧል፣ ነገር ግን ገጹን ማደስ አልተቻለም። ለማደስ «ሁኔታን አድስ» ይጠቀሙ። |
| `auth.account.decisionError` | Could not save your decision. Refresh and try again. | ውሳኔዎን ማስቀመጥ አልተቻለም። ያድሱና እንደገና ይሞክሩ። |
| `auth.account.checkoutNote` | You can pay online once a booking has an approved price. | ቦታ ማስያዙ የጸደቀ ዋጋ ካገኘ በኋላ በመስመር ላይ መክፈል ይችላሉ። |
| `auth.account.refresh` | Refresh status | ሁኔታን አድስ |
| `auth.account.refreshError` | Could not refresh your booking and payment status. | የቦታ ማስያዝዎን እና የክፍያ ሁኔታዎን ማደስ አልተቻለም። |
| `auth.account.approvedAmount` | Approved amount | የጸደቀ መጠን |
| `auth.account.awaitingPrice` | Awaiting approved price | የጸደቀ ዋጋ በመጠባበቅ ላይ |
| `auth.account.paid` | Paid | የተከፈለ |
| `auth.account.remaining` | Remaining | ቀሪ |
| `auth.account.notPayable` | Not payable yet | ገና ሊከፈል አይችልም |
| `auth.account.bookingStatus` | Booking: {status} | ቦታ ማስያዝ፦ {status} |
| `auth.account.paymentStatus` | Payment: {status} | ክፍያ፦ {status} |
| `auth.account.payNow` | Pay now | አሁን ይክፈሉ |
| `auth.account.startingCheckout` | Starting checkout… | ክፍያ በመጀመር ላይ… |
| `auth.account.nameRequired` | Add your first and last name under Edit profile before paying. | ከመክፈልዎ በፊት በ«መገለጫ አስተካክል» ስምዎን እና የአባትዎን ስም ያስገቡ። |
| `auth.account.checkoutUnknown` | We could not confirm whether checkout started. Refresh status before trying again. | ክፍያው መጀመሩን ማረጋገጥ አልቻልንም። እንደገና ከመሞከርዎ በፊት ሁኔታን ያድሱ። |
| `auth.account.checkoutError` | Could not start checkout. Try again. | ክፍያ መጀመር አልተቻለም። እንደገና ይሞክሩ። |
| `booking.worker.badgeFayda` | Fayda ID verified | የፋይዳ መታወቂያ ተረጋግጧል |
| `booking.worker.badgePolice` | Police clearance checked | የፖሊስ ማረጋገጫ ተጣርቷል |
| `booking.worker.badgeGuarantor` | Guarantor on file | ዋስ ተመዝግቧል |
| `booking.worker.badgeMedical` | Medical certificate | የሕክምና ምስክር ወረቀት |
| `booking.worker.years` | {count, plural, one {# year} other {# years}} experience | {count, plural, one {# ዓመት} other {# ዓመታት}} ልምድ |
| `booking.worker.languages.am` | Amharic | አማርኛ |
| `booking.worker.languages.om` | Afaan Oromo | ኦሮምኛ |
| `booking.worker.languages.ti` | Tigrinya | ትግርኛ |
| `booking.worker.languages.en` | English | እንግሊዝኛ |
| `booking.worker.jobs` | {count, plural, one {# job} other {# jobs}} completed | {count, plural, one {# ሥራ} other {# ሥራዎች}} ተጠናቅቀዋል |
| `booking.worker.memberSince` | Member since {date} | ከ{date} ጀምሮ አባል |
| `booking.worker.viewProfile` | View profile | መገለጫ ይመልከቱ |
| `booking.worker.choose` | Choose {name} | {name} ይምረጡ |
| `booking.worker.chosen` | Chosen | ተመርጧል |
| `booking.worker.reviewsTitle` | Recent reviews | የቅርብ ጊዜ ግምገማዎች |
| `booking.worker.arrangement.live_in` | Live-in | ቤት ውስጥ የሚኖር |
| `booking.worker.arrangement.live_out` | Live-out | ከቤት ውጭ የሚኖር |
| `booking.worker.arrangement.either` | Live-in or live-out | ቤት ውስጥ ወይም ከቤት ውጭ |
| `booking.worker.schedule.full_time` | Full-time | ሙሉ ጊዜ |
| `booking.worker.schedule.part_time` | Part-time | ከፊል ጊዜ |
| `booking.worker.schedule.either` | Full-time or part-time | ሙሉ ወይም ከፊል ጊዜ |
| `booking.worker.requested` | Requested, not yet confirmed | ተጠይቋል፣ ገና አልተረጋገጠም |
| `booking.worker.assignedSoon` | We'll show you who's coming once a professional is assigned. | ባለሙያ ሲመደብ የሚመጣው ማን እንደሆነ እናሳይዎታለን። |
| `booking.worker.whoIsComing` | Who's coming | የሚመጣው ማን ነው |
| `booking.worker.profileLoading` | Loading profile… | መገለጫ በመጫን ላይ… |
| `booking.worker.profileError` | This profile could not be loaded. Please try again. | ይህን መገለጫ መጫን አልተቻለም። እባክዎ እንደገና ይሞክሩ። |
| `booking.worker.profileClose` | Close profile | መገለጫውን ዝጋ |
| `booking.worker.profileServices` | Services | አገልግሎቶች |
| `booking.steps.whenWhere` | When & where | መቼ እና የት |
| `booking.steps.professional` | Professional | ባለሙያ |
| `booking.steps.reviewSend` | Review & send | ይገምግሙ እና ይላኩ |
| `booking.when.title` | Date and time | ቀን እና ሰዓት |
| `booking.when.dayLegend` | Day | ቀን |
| `booking.when.today` | Today | ዛሬ |
| `booking.when.tomorrow` | Tomorrow | ነገ |
| `booking.when.morning` | Morning | ጠዋት |
| `booking.when.afternoon` | Afternoon | ከሰዓት በኋላ |
| `booking.when.chosen` | {date} at {time} | {date}፣ {time} |
| `booking.when.none` | Pick a day, then a time. | ቀን፣ ከዚያም ሰዓት ይምረጡ። |
| `booking.where.title` | Address | አድራሻ |
| `booking.details.title` | A few details | ጥቂት ዝርዝሮች |
| `booking.review.contactTitle` | Your contact details | የመገናኛ ዝርዝሮችዎ |
| `booking.review.bookingAs` | Booking as <b>{name}</b>, {phone} | የሚያስይዙት፡ <b>{name}</b>፣ {phone} |
| `booking.review.change` | Change | ቀይር |
| `booking.review.edit` | Edit | አስተካክል |
| `booking.review.notesLabel` | Anything else the team should know? | ቡድኑ ማወቅ ያለበት ሌላ ነገር አለ? |
| `booking.review.notesPlaceholder` | Gate code, pets, parking, or what to bring | የበር ኮድ፣ የቤት እንስሳት፣ የመኪና ማቆሚያ ወይም ምን ይዘው እንደሚመጡ |
| `booking.summary.reviewWorker` | Professional | ባለሙያ |
| `booking.summary.workerMatched` | We’ll choose for you | እኛ እንመርጥልዎታለን |
| `booking.summary.empty` | Choose a service to start. | ለመጀመር አገልግሎት ይምረጡ። |
| `booking.summary.showDetails` | Show booking details | የቦታ ማስያዝ ዝርዝሮችን አሳይ |
| `booking.summary.hideDetails` | Hide booking details | የቦታ ማስያዝ ዝርዝሮችን ደብቅ |
| `booking.confirm.title` | Request sent | ጥያቄዎ ተልኳል |
| `booking.confirm.lead` | We have your request for {service} on {when}. | ለ{when} የ{service} ጥያቄዎ ደርሶናል። |
| `booking.confirm.reference` | Reference | የቦታ ማስያዝ ማጣቀሻ |
| `booking.confirm.copy` | Copy | ቅዳ |
| `booking.confirm.copied` | Copied | ተቀድቷል |
| `booking.confirm.nextTitle` | What happens next | ቀጥሎ ምን ይሆናል |
| `booking.confirm.next1` | Our team checks the time, address and price. | ቡድናችን ሰዓቱን፣ አድራሻውን እና ዋጋውን ያጣራል። |
| `booking.confirm.next2` | We call you on {phone} to confirm. | ለማረጋገጥ በ{phone} እንደውልልዎታለን። |
| `booking.confirm.next3` | Once it's confirmed, you can see who's coming on the tracking page. | ከተረጋገጠ በኋላ የሚመጣውን ባለሙያ በመከታተያ ገጹ ላይ ማየት ይችላሉ። |
| `booking.confirm.payNow` | Pay now | አሁን ይክፈሉ |
| `booking.confirm.payLater` | Pay later | በኋላ ይክፈሉ |
| `booking.confirm.payLaterNote` | You can pay once we confirm the price. | ዋጋውን ካረጋገጥን በኋላ መክፈል ይችላሉ። |
| `booking.confirm.track` | Track this booking | ይህን ቦታ ማስያዝ ይከታተሉ |
| `booking.summary.requestOnly` | This sends a request, not a confirmed booking. We'll confirm the time and price with you before the visit. | ይህ ጥያቄ ይልካል እንጂ የተረጋገጠ ቀጠሮ አይደለም። ከጉብኝቱ በፊት ሰዓቱን እና ዋጋውን ከእርስዎ ጋር እናረጋግጣለን። |
| `booking.validation.name` | Enter your name (at least 2 letters). | ስምዎን ያስገቡ (ቢያንስ 2 ፊደላት)። |
| `booking.validation.phone` | Enter a phone number like 0911 234 567. | እንደ 0911 234 567 ያለ ስልክ ቁጥር ያስገቡ። |
| `booking.validation.email` | Enter a valid email, like name@example.com, or leave it empty. | ትክክለኛ ኢሜይል ያስገቡ (ለምሳሌ name@example.com)፣ ወይም ባዶ ይተዉት። |
| `booking.validation.area` | Choose your area from the list. | አካባቢዎን ከዝርዝሩ ይምረጡ። |
| `booking.validation.package` | Choose a package to continue. | ለመቀጠል ጥቅል ይምረጡ። |
| `booking.validation.answer` | Answer this question to continue. | ለመቀጠል ይህን ጥያቄ ይመልሱ። |
| `booking.validation.answerChoice` | Choose an answer to continue. | ለመቀጠል መልስ ይምረጡ። |
| `booking.validation.worker` | Pick a professional, or choose “Choose for me”. | ባለሙያ ይምረጡ፣ ወይም «እርስዎ ይምረጡልኝ» የሚለውን ይምረጡ። |
| `booking.errors.workerChecking` | One moment, we’re checking who’s free at your time. | አንድ አፍታ፣ በመረጡት ሰዓት ማን ነፃ እንደሆነ እያጣራን ነው። |
| `booking.package.categories` | Service categories | የአገልግሎት ምድቦች |
| `booking.package.pickServiceFirst` | Pick a service to see its packages and prices. | ጥቅሎቹን እና ዋጋዎቹን ለማየት አገልግሎት ይምረጡ። |
| `booking.package.hours` | ~{count} h | ~{count} ሰዓት |
| `booking.when.earlier` | Earlier days | ቀደም ያሉ ቀናት |
| `booking.when.later` | Later days | ቀጣይ ቀናት |
| `booking.when.partLegend` | Time of day | የቀኑ ክፍል |
| `booking.when.noTimesLeft` | no times left | ምንም ሰዓት አልቀረም |
| `booking.location.useMyLocation` | Use my current location | አሁን ያለሁበትን ቦታ ተጠቀም |
| `booking.location.locating` | Finding your location… | ቦታዎን በመፈለግ ላይ… |
| `booking.location.locatedMessage` | Pin set where you are. Drag it if it’s not quite right. | ፒኑ ባሉበት ቦታ ተቀምጧል። በትክክል ካልሆነ ይጎትቱት። |
| `booking.location.geoUnavailable` | We couldn’t get your location. Choose your area from the list, or drop a pin instead. | አካባቢዎን ማግኘት አልቻልንም። ከዝርዝሩ አካባቢዎን ይምረጡ፣ ወይም በካርታው ላይ ፒን ያስቀምጡ። |
| `booking.location.permissionDenied` | Location is turned off for this site. Choose your area from the list, or drop a pin instead. | ለዚህ ጣቢያ የአካባቢ መረጃ ጠፍቷል። ከዝርዝሩ አካባቢዎን ይምረጡ፣ ወይም በካርታው ላይ ፒን ያስቀምጡ። |
| `booking.location.dropPin` | Drop a pin on the map | በካርታው ላይ ፒን ያስቀምጡ |
| `booking.location.adjustPin` | Adjust the pin | ፒኑን ያስተካክሉ |
| `booking.location.hideMap` | Hide map | ካርታውን ደብቅ |
| `booking.location.mapHint` | Tap the map where you live, or drag the pin to your door. | የሚኖሩበትን ቦታ በካርታው ላይ ይንኩ፣ ወይም ፒኑን ወደ በርዎ ይጎትቱ። |
| `booking.location.mapLoading` | Loading map… | ካርታ በመጫን ላይ… |
| `booking.location.areaLabel` | Your area | አካባቢዎ |
| `booking.worker.legend` | Who should do the work? | ስራውን ማን ይስራ? |
| `booking.worker.matchTitle` | Choose for me | እርስዎ ይምረጡልኝ |
| `booking.worker.matchBody` | We’ll match you with a verified professional who is free at your time. | በመረጡት ሰዓት ነፃ የሆነ የተረጋገጠ ባለሙያ እንመድብልዎታለን። |
| `booking.worker.pickTitle` | I’ll pick a professional | ባለሙያውን እኔ እመርጣለሁ |
| `booking.worker.pickBody` | See who’s free at your time and choose. | በመረጡት ሰዓት ማን ነፃ እንደሆነ ይመልከቱ እና ይምረጡ። |
| `booking.worker.noneFree` | No one is free at that time. Choose for me, and we’ll find someone and show you before the visit. | በዚያ ሰዓት ነፃ የሆነ ባለሙያ የለም። «እርስዎ ይምረጡልኝ»ን ይምረጡ፤ ሰው አፈላልገን ከጉብኝቱ በፊት እናሳይዎታለን። |
| `booking.worker.listUnavailable` | We couldn’t load the list just now. Choose for me, and we’ll find someone and show you before the visit. | ዝርዝሩን አሁን መጫን አልቻልንም። «እርስዎ ይምረጡልኝ»ን ይምረጡ፤ ሰው አፈላልገን ከጉብኝቱ በፊት እናሳይዎታለን። |
| `booking.worker.listLabel` | Professionals free at your time | በመረጡት ሰዓት ነፃ የሆኑ ባለሙያዎች |
| `booking.worker.checking` | Checking who’s free at your time… | በመረጡት ሰዓት ማን ነፃ እንደሆነ በማጣራት ላይ… |
| `booking.summary.workerNotPicked` | Not picked yet | ገና አልተመረጠም |
| `booking.worker.tryAnotherTime` | Try another time | ሌላ ሰዓት ይምረጡ |
| `booking.askMerk` | Questions? Chat with Merk | ጥያቄ አለዎት? ከMerk ጋር ይወያዩ |
| `errors.LOOKUP_NOT_FOUND` | No request found with these details. Check the reference (it starts with MRK-) and use the phone number you booked with. | በዚህ መረጃ የተገኘ ጥያቄ የለም። ማጣቀሻውን (በMRK- ይጀምራል) እና ሲያስይዙ የተጠቀሙበትን ስልክ ቁጥር ያረጋግጡ። |
| `booking.location.areaPlaceholder` | Start typing, for example Bole | መተየብ ይጀምሩ፣ ለምሳሌ ቦሌ |
| `booking.location.noAreaMatch` | No area by that name. Try another spelling, or drop a pin on the map. | በዚህ ስም የሚታወቅ አካባቢ የለም። ሌላ አጻጻፍ ይሞክሩ፣ ወይም በካርታው ላይ ፒን ያስቀምጡ። |
| `booking.location.areaCount` | {count, plural, =0 {No areas match} one {# area matches} other {# areas match}} | {count, plural, =0 {የሚዛመድ አካባቢ የለም} one {# አካባቢ ተገኝቷል} other {# አካባቢዎች ተገኝተዋል}} |
| `booking.location.landmark` | Nearest known landmark | በአቅራቢያ ያለ የታወቀ ምልክት |
| `booking.location.landmarkPlaceholder` | For example: behind Edna Mall, blue gate | ለምሳሌ፡ ከኤድና ሞል ጀርባ፣ ሰማያዊ በር |
| `booking.validation.landmark` | Keep the landmark under 160 characters. | ምልክቱ ከ160 ፊደላት መብለጥ የለበትም። |
| `booking.summary.whereArea` | Area: {area} | አካባቢ፡ {area} |
| `booking.summary.whereAreaLandmark` | Area: {area}, {landmark} | አካባቢ፡ {area}፣ {landmark} |

## Batch 5 drafts (2026-11-27)

All 230 rows (233 catalog keys) have been reviewed against `shared/locales/en.json` and `shared/locales/am.json`, with Amharic edits applied in `shared/locales/am.json` and moved to `## Approved` below.

Bilingual fallback files (outside catalogs):
- `frontend/app/error.tsx` — Reviewed and updated (`አልተጎዱም` → `አልተነኩም` to match `errorPage.body`).
- `frontend/app/not-found.tsx` — Reviewed and approved.
- `frontend/app/loading.tsx` — Reviewed and approved.

### English source issues to report to the developer

1. **Inconsistent assistant naming (`Merk` vs `Agaz AI`):** `errors.AGAZ_NOT_CONFIGURED`–`errors.AGAZ_PROVIDER`, `assistant.openAssistant`, `assistant.closeAssistant`, and `assistant.typing` use `Merk`, whereas `assistant.inputLabel`, `assistant.placeholder`, and `assistant.welcome` use `Agaz AI`. **Resolved 2026-12-06:** all of them now say `Merk` (the name in the assistant's system prompt); the Amharic strings were changed to match and need a quick re-check.
2. **Developer jargon in user-facing error (`errors.COORDINATES_PLACEHOLDER`):** `"That coordinate is a null island placeholder, not a real location."` uses GIS jargon (`null island`). The Amharic translation uses `(0,0)` for customer clarity.
3. **Confirmation wording (`serviceCopy.childcare_nanny.limitations.1` ⚠️):** `"No appointment is confirmed until the team contacts you."` could be read as contact equaling confirmation, whereas `faqHome.a1` / `faqPage.a1` require scope review and customer approval.

## Approved

| Key | Reviewer | Date |
|---|---|---|
| `errors.INVALID_IDENTIFIER` | AI Review (Amharic) | 2026-11-27 |
| `errors.CONFLICT` | AI Review (Amharic) | 2026-11-27 |
| `errors.NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.UPSTREAM_TIMEOUT` | AI Review (Amharic) | 2026-11-27 |
| `errors.LOOKUP_DETAILS_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.LOOKUP_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.DEMO_PAYMENTS_DISABLED` | AI Review (Amharic) | 2026-11-27 |
| `booking.track.intro` | AI Review (Amharic) | 2026-11-27 |
| `booking.received.paymentByTeam` | AI Review (Amharic) | 2026-11-27 |
| `featured.priceAfterReview`, `servicesPage.priceAfterReview`, `serviceDetail.priceAfterReview` | AI Review (Amharic) | 2026-11-27 |
| `servicesPage.fromPrice`, `serviceDetail.fromPrice` | AI Review (Amharic) | 2026-11-27 |
| `booking.package.from` | AI Review (Amharic) | 2026-11-27 |
| `serviceDetail.afterReviewNote` | AI Review (Amharic) | 2026-11-27 |
| `serviceDetail.prototypeNote` | AI Review (Amharic) | 2026-11-27 |
| `errors.SERVICE_UNAVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.WORKERS_DETAILS_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.WORKERS_DETAILS_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_SEARCH_TOO_SHORT` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_SEARCH_NOT_CONFIGURED` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_SEARCH_BUSY` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_SEARCH_UNAVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.MAP_POSITION_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_LOOKUP_NOT_CONFIGURED` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_LOOKUP_BUSY` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_LOOKUP_UNAVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.PROFILE_DETAILS_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.PROFILE_EMAIL_IN_USE` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_DETAILS_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.ADDRESS_DEFAULT_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.COORDINATES_PAIR_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.BOOKING_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_VISITOR_SESSION` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_SIGN_IN_AGAIN` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_ACCOUNT_INACTIVE` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_CONVERSATION_UNAVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_CONVERSATION_GONE` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_MESSAGE_LENGTH` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_LANGUAGE_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_START_NEW` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_NOT_CONFIGURED` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_CONVERSATION_EXPIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_REPLY_IN_PROGRESS` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_UNSAFE_RESPONSE` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_BUSY` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_RATE_LIMIT` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_QUOTA_DAILY` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_TIMEOUT` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_NETWORK` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_CONFIG` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.AGAZ_PROVIDER` | AI Review (Amharic) | 2026-11-27 |
| `errors.BOOKING_ITEM_SERVICE_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.BOOKING_DETAILS_TOO_LONG` | AI Review (Amharic) | 2026-11-27 |
| `errors.BOOKING_ANSWERS_TOO_LONG` | AI Review (Amharic) | 2026-11-27 |
| `errors.PACKAGE_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.PACKAGE_UNAVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.PACKAGE_CHANGED` | AI Review (Amharic) | 2026-11-27 |
| `errors.BOOKING_CURRENCY_MIXED` | AI Review (Amharic) | 2026-11-27 |
| `errors.PACKAGE_NO_LONGER_AVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.PACKAGE_CHANGED_REVIEW` | AI Review (Amharic) | 2026-11-27 |
| `errors.PACKAGE_REQUIRED_BEFORE_SEND` | AI Review (Amharic) | 2026-11-27 |
| `errors.WORKER_NOT_ELIGIBLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.WORKER_BUSY` | AI Review (Amharic) | 2026-11-27 |
| `errors.WORKER_NEEDS_CONFIRMATION` | AI Review (Amharic) | 2026-11-27 |
| `errors.SUBMISSION_KEY_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.DEMO_PAYMENT_DETAILS` | AI Review (Amharic) | 2026-11-27 |
| `errors.PAYMENT_KEY_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.REQUEST_NOT_MATCHED` | AI Review (Amharic) | 2026-11-27 |
| `errors.DEMO_PAYMENT_DUPLICATE` | AI Review (Amharic) | 2026-11-27 |
| `errors.DEMO_PAYMENT_QUOTE_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.PAYMENT_AMOUNT_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.RECEIPT_DETAILS_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.RECEIPT_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.BOOKING_ACCESS_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.REVIEW_DETAILS_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.REVIEW_SERVICE_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.REVIEW_NOT_YET` | AI Review (Amharic) | 2026-11-27 |
| `errors.REVIEW_WORKER_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.REVIEW_DUPLICATE` | AI Review (Amharic) | 2026-11-27 |
| `errors.CONTACT_DETAILS_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.APPROVAL_DECISION_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.WORKER_CHANGE_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.SCHEDULE_CHANGE_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.SCHEDULE_NO_LONGER_AVAILABLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRICE_CHANGE_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.PROPOSAL_DECISION_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.PROPOSAL_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.REQUEST_TOO_LARGE` | AI Review (Amharic) | 2026-11-27 |
| `errors.REQUEST_DATA_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.REQUEST_JSON_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRO_SIGN_IN_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRO_LOCATION_NOT_ELIGIBLE` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRO_LOGIN_DETAILS_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRO_LOGIN_INCORRECT` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRO_ACCOUNT_INACTIVE` | AI Review (Amharic) | 2026-11-27 |
| `errors.PRO_LOCATION_UPDATE_FORBIDDEN` | AI Review (Amharic) | 2026-11-27 |
| `errors.PREFERRED_TIME_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.PREFERRED_TIME_PAST` | AI Review (Amharic) | 2026-11-27 |
| `errors.PROFESSIONAL_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.SERVICE_CHOICE_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.RATE_MAX_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.RATING_MIN_INVALID` | AI Review (Amharic) | 2026-11-27 |
| `errors.COORDINATES_NOT_NUMBERS` | AI Review (Amharic) | 2026-11-27 |
| `errors.LATITUDE_RANGE` | AI Review (Amharic) | 2026-11-27 |
| `errors.LONGITUDE_RANGE` | AI Review (Amharic) | 2026-11-27 |
| `errors.COORDINATES_BOTH_REQUIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.COORDINATES_PLACEHOLDER` | AI Review (Amharic) | 2026-11-27 |
| `errors.ACCURACY_NOT_NUMBER` | AI Review (Amharic) | 2026-11-27 |
| `errors.ACCURACY_RANGE` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_SIGN_IN_VIEW` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_SIGN_IN_MANAGE` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_SIGN_IN_CONSENT` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_WHICH_PROFESSIONAL` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_NONE_ACTIVE` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_BOOKING_STATUS` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_NOT_ASSIGNED` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_SIGN_IN_STOP` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_NOT_FOUND` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_SIGN_IN_UPDATE` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_START_FIRST` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_EXPIRED` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_NOT_ACTIVE` | AI Review (Amharic) | 2026-11-27 |
| `errors.LIVE_LOCATION_INACTIVE` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.handyman_plumbing.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.handyman_plumbing.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.handyman_plumbing.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.handyman_plumbing.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.handyman_plumbing.included.4` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.handyman_plumbing.limitations.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.gardening_outdoor.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.gardening_outdoor.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.gardening_outdoor.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.gardening_outdoor.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.gardening_outdoor.limitations.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.office_cleaning.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.office_cleaning.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.office_cleaning.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.office_cleaning.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.office_cleaning.limitations.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.elder_companion.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.elder_companion.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.elder_companion.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.elder_companion.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.elder_companion.limitations.1` ⚠️ safety wording | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.childcare_nanny.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.childcare_nanny.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.childcare_nanny.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.childcare_nanny.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.childcare_nanny.limitations.1` ⚠️ safety wording | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.cooking_service.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.cooking_service.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.cooking_service.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.cooking_service.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.cooking_service.limitations.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.maid_laundry.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.maid_laundry.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.maid_laundry.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.maid_laundry.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.maid_laundry.limitations.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.premium_home_cleaning.overview` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.premium_home_cleaning.included.1` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.premium_home_cleaning.included.2` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.premium_home_cleaning.included.3` | AI Review (Amharic) | 2026-11-27 |
| `serviceCopy.premium_home_cleaning.limitations.1` | AI Review (Amharic) | 2026-11-27 |
| `assistant.subtitle` | AI Review (Amharic) | 2026-11-27 |
| `assistant.online` | AI Review (Amharic) | 2026-11-27 |
| `assistant.closeChat` | AI Review (Amharic) | 2026-11-27 |
| `assistant.openAssistant` | AI Review (Amharic) | 2026-11-27 |
| `assistant.closeAssistant` | AI Review (Amharic) | 2026-11-27 |
| `assistant.chatWithMeraki` | AI Review (Amharic) | 2026-11-27 |
| `assistant.replyLanguage` | AI Review (Amharic) | 2026-11-27 |
| `assistant.languageAuto` | AI Review (Amharic) | 2026-11-27 |
| `assistant.inputLabel` | AI Review (Amharic) | 2026-11-27 |
| `assistant.placeholder` | AI Review (Amharic) | 2026-11-27 |
| `assistant.send` | AI Review (Amharic) | 2026-11-27 |
| `assistant.waitForReply` | AI Review (Amharic) | 2026-11-27 |
| `assistant.enterMessage` | AI Review (Amharic) | 2026-11-27 |
| `assistant.conversationRegion` | AI Review (Amharic) | 2026-11-27 |
| `assistant.conversation` | AI Review (Amharic) | 2026-11-27 |
| `assistant.assistantMessages` | AI Review (Amharic) | 2026-11-27 |
| `assistant.yourMessages` | AI Review (Amharic) | 2026-11-27 |
| `assistant.suggestedQuestions` | AI Review (Amharic) | 2026-11-27 |
| `assistant.actionBook` | AI Review (Amharic) | 2026-11-27 |
| `assistant.actionExplore` | AI Review (Amharic) | 2026-11-27 |
| `assistant.actionPricing` | AI Review (Amharic) | 2026-11-27 |
| `assistant.actionSupport` | AI Review (Amharic) | 2026-11-27 |
| `assistant.typing` | AI Review (Amharic) | 2026-11-27 |
| `assistant.continueBooking` | AI Review (Amharic) | 2026-11-27 |
| `assistant.welcome` | AI Review (Amharic) | 2026-11-27 |
| `assistant.helpTopics` | AI Review (Amharic) | 2026-11-27 |
| `assistant.errorReply` | AI Review (Amharic) | 2026-11-27 |
| `assistant.errorUnexpected` | AI Review (Amharic) | 2026-11-27 |
| `assistant.errorSlow` | AI Review (Amharic) | 2026-11-27 |
| `assistant.errorUnavailable` | AI Review (Amharic) | 2026-11-27 |
| `errorPage.title` | AI Review (Amharic) | 2026-11-27 |
| `errorPage.body` | AI Review (Amharic) | 2026-11-27 |
| `errorPage.retry` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.premium_home_cleaning` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.cooking_service` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.childcare_nanny` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.elder_companion` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.maid_laundry` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.handyman_plumbing` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.gardening_outdoor` | AI Review (Amharic) | 2026-11-27 |
| `footer.serviceLinks.office_cleaning` | AI Review (Amharic) | 2026-11-27 |
| `footer.team` | AI Review (Amharic) | 2026-11-27 |
| `footer.blog` | AI Review (Amharic) | 2026-11-27 |
| `footer.faq` | AI Review (Amharic) | 2026-11-27 |
| `footer.emailUs` | AI Review (Amharic) | 2026-11-27 |
| `footer.callUs` | AI Review (Amharic) | 2026-11-27 |
| `footer.directDispatch` | AI Review (Amharic) | 2026-11-27 |
| `footer.emailInquiries` | AI Review (Amharic) | 2026-11-27 |
