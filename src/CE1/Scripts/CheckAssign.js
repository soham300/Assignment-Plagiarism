import {
  addfiles,
  processEntry,
  createChunksLinear,
  buildthegrams,
  applyalgo,
  getthecommongrams,
  createAnimationDocs,
  countUp,
  highlightMatchesInText,
  getFileType,
} from "../../Backend/CheckBackend.js";

export async function updateNavbar() {
  const token = localStorage.getItem("token");

  const loginButton = document.getElementById("loginNavButton");
  const signupButton = document.getElementById("signupNavButton");
  const profileWrap = document.getElementById("profileWrap");
  const profileButton = document.getElementById("profileButton");

  const mobileLoginButton = document.getElementById("mobileLoginButton");
  const mobileSignupButton = document.getElementById("mobileSignupButton");
  const mobileProfileWrap = document.getElementById("mobileProfileWrap");
  const mobileProfileButton = document.getElementById("mobileProfileButton");

  function showLoggedOut() {
    if (loginButton) loginButton.style.display = "";
    if (signupButton) signupButton.style.display = "";
    if (profileWrap) profileWrap.classList.remove("show");

    if (mobileLoginButton) mobileLoginButton.style.display = "";
    if (mobileSignupButton) mobileSignupButton.style.display = "";
    if (mobileProfileWrap) mobileProfileWrap.classList.remove("show");
  }

  function showLoggedIn(username) {
    const firstLetter = username?.charAt(0).toUpperCase() || "?";

    if (loginButton) loginButton.style.display = "none";
    if (signupButton) signupButton.style.display = "none";
    if (profileWrap) profileWrap.classList.add("show");
    if (profileButton) profileButton.textContent = firstLetter;

    if (mobileLoginButton) mobileLoginButton.style.display = "none";
    if (mobileSignupButton) mobileSignupButton.style.display = "none";
    if (mobileProfileWrap) mobileProfileWrap.classList.add("show");
    if (mobileProfileButton) {
      mobileProfileButton.textContent = firstLetter;
    }
  }

  // Case 1: No saved token
  if (!token) {
    showLoggedOut();
    return;
  }

  try {
    const response = await fetch("http://localhost:8005/profile", {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    // Case 2: Token is invalid or expired
    if (response.status === 401) {
      localStorage.removeItem("token");
      showLoggedOut();

      if (typeof showCustomAlert === "function") {
        await showCustomAlert("Your session has expired. Please log in again.");
      }
      return;
    }

    if (!response.ok) {
      throw new Error(`Profile request failed: ${response.status}`);
    }

    // Case 3: Token is valid
    const result = await response.json();
    console.log(result);
    showLoggedIn(result[0].username);
  } catch (error) {
    console.error("Navbar update error:", error);
  }
}

// Navbar scroll effect
const navbar = document.getElementById("navbar");
window.addEventListener("scroll", () => {
  if (window.scrollY > 20) {
    navbar.classList.add("scrolled");
  } else {
    navbar.classList.remove("scrolled");
  }
});

// Mobile menu toggle
const navToggle = document.getElementById("navToggle");
const nav = document.querySelector(".nav");
if (navToggle) {
  navToggle.addEventListener("click", () => {
    nav.classList.toggle("open");
    const isOpen = nav.classList.contains("open");
    navToggle.setAttribute("aria-expanded", isOpen);
  });
}

// Profile menu toggle
const profileButton = document.getElementById("profileButton");
const profileMenu = document.getElementById("profileMenu");
const mobileProfileButton = document.getElementById("mobileProfileButton");
const mobileProfileMenu = document.getElementById("mobileProfileMenu");

function toggleProfileMenu(btn, menu) {
  if (btn && menu) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = menu.classList.toggle("open");
      btn.setAttribute("aria-expanded", isOpen);
    });
  }
}

toggleProfileMenu(profileButton, profileMenu);
toggleProfileMenu(mobileProfileButton, mobileProfileMenu);

// Close profile menu when clicking outside
document.addEventListener("click", (e) => {
  if (
    profileMenu &&
    !profileMenu.contains(e.target) &&
    profileButton &&
    !profileButton.contains(e.target)
  ) {
    profileMenu.classList.remove("open");
    profileButton.setAttribute("aria-expanded", "false");
  }
  if (
    mobileProfileMenu &&
    !mobileProfileMenu.contains(e.target) &&
    mobileProfileButton &&
    !mobileProfileButton.contains(e.target)
  ) {
    mobileProfileMenu.classList.remove("open");
    mobileProfileButton.setAttribute("aria-expanded", "false");
  }
});

updateNavbar();

// Logout logic
const logoutButtons = document.querySelectorAll(".logout-item");
logoutButtons.forEach((btn) => {
  btn.addEventListener("click", () => {});
});

// Application state
let currentMode = "student";
let fileList = [];
let refStudentFiles = [];
let refTeacherFile = null;
let rawTextMap = {};
let localChunks = [];
let isRunning = false;

const dropZoneLeft = document.getElementById("dropLeft");
const fileInputLeft = document.getElementById("fileInputLeft");
const dropZoneRight = document.getElementById("dropRight");
const fileInputRight = document.getElementById("fileInputRight");
const analyzeBtn = document.getElementById("analyzeBtn");

const viewUpload = document.getElementById("viewUpload");
const viewAnimation = document.getElementById("viewAnimation");
const viewResults = document.getElementById("viewResults");

const aEngine = document.getElementById("aEngine");
const aStage = document.getElementById("aStage");
const progFill = document.getElementById("progFill");
const progPct = document.getElementById("progPct");
const progMsg = document.getElementById("progMsg");
const aeStatus = document.getElementById("aeStatus");
const animStatusText = document.getElementById("animStatusText");
const animStatus = document.getElementById("animStatus");

function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function setProgressStep(stepNumber) {
  const steps = document.querySelectorAll(".p-step");
  const connectors = document.querySelectorAll(".p-connector");

  for (let i = 0; i < steps.length; i++) {
    const step = Number(steps[i].dataset.step);
    if (step < stepNumber) {
      steps[i].className = "p-step done";
    } else if (step === stepNumber) {
      steps[i].className = "p-step active";
    } else {
      steps[i].className = "p-step";
    }
  }

  for (let i = 0; i < connectors.length; i++) {
    if (i + 1 < stepNumber) {
      connectors[i].classList.add("filled");
    } else {
      connectors[i].classList.remove("filled");
    }
  }
}

function showView(view) {
  viewUpload.classList.remove("active");
  viewAnimation.classList.remove("active");
  viewResults.classList.remove("active");
  view.classList.add("active");
  window.scrollTo(0, 0);
}

function updateProgress(percent, message) {
  if (progFill) progFill.style.width = percent + "%";
  if (progPct) progPct.textContent = percent + "%";
  if (progMsg) progMsg.textContent = message;
  if (aeStatus) aeStatus.textContent = message;
}

// Mode switching (Student vs Student, Student vs Teacher, Student vs Database)
const modeCards = document.querySelectorAll(".mode-card");
const uploadLayout = document.getElementById("uploadLayout");
const filePanelSingle = document.getElementById("filePanelSingle");
const zoneRight = document.getElementById("zoneRight");


for (let i = 0; i < modeCards.length; i++) {
  modeCards[i].addEventListener("click", function () {
    currentMode = this.dataset.mode;

    for (let j = 0; j < modeCards.length; j++) {
      modeCards[j].classList.remove("selected");
      modeCards[j].setAttribute("aria-checked", "false");
    }

    this.classList.add("selected");
    this.setAttribute("aria-checked", "true");

    fileList = [];
    refStudentFiles = [];
    refTeacherFile = null;
    rawTextMap = {};
    localChunks = [];

    if (currentMode === "reference") {
      zoneRight.style.display = "flex";
      filePanelSingle.style.display = "none";
      uploadLayout.className = "upload-layout dual";

      document.getElementById("labelLeft").textContent = "Files";
      document.getElementById("chipLeft").textContent = "S";
      document.getElementById("summaryText").innerHTML =
        "Upload a <b>student file</b> and the <b>teacher reference</b> to compare.";
    } else if (currentMode === "database") {
      zoneRight.style.display = "none";
      filePanelSingle.style.display = "flex";
      uploadLayout.className = "upload-layout single";

      document.getElementById("labelLeft").textContent = "Files";
      document.getElementById("chipLeft").textContent = "DB";
      document.getElementById("summaryText").innerHTML =
        "Upload <b>one assignment file</b> to check it against the corpus database.";
    } else {
      zoneRight.style.display = "none";
      filePanelSingle.style.display = "flex";
      uploadLayout.className = "upload-layout single";

      document.getElementById("labelLeft").textContent = "Files";
      document.getElementById("chipLeft").textContent = "S";
      document.getElementById("summaryText").innerHTML =
        "Upload <b>two or more student files</b> to compare them against each other.";
    }

    renderFileList();
    checkButtonState();
  });
}

function renderFileList() {
  if (currentMode === "student" || currentMode === "database") {
    const container = document.getElementById("fileListSingle");
    const badge = document.getElementById("fileCountBadgeSingle");
    const countText = document.getElementById("fileCountSingle");

    container.innerHTML = "";
    addfiles(null, fileList, container);

    if (badge) badge.textContent = fileList.length;
    if (countText) {
      countText.textContent =
        fileList.length + (fileList.length === 1 ? " file selected" : " files selected");
    }

    const removeButtons = container.querySelectorAll(".f-remove");
    for (let i = 0; i < removeButtons.length; i++) {
      removeButtons[i].addEventListener("click", function (event) {
        event.stopPropagation();
        const index = Number(this.dataset.idx);
        fileList.splice(index, 1);
        renderFileList();
        checkButtonState();
      });
    }
  } else {
    const leftContainer = document.getElementById("fileListLeft");
    const leftCount = document.getElementById("fileCountLeft");
    leftContainer.innerHTML = "";
    addfiles(null, refStudentFiles, leftContainer);
    if (leftCount) {
      leftCount.textContent =
        refStudentFiles.length + (refStudentFiles.length === 1 ? " file" : " files");
    }

    let leftRemoveButtons = leftContainer.querySelectorAll(".f-remove");
    for (let i = 0; i < leftRemoveButtons.length; i++) {
      leftRemoveButtons[i].addEventListener("click", function (event) {
        event.stopPropagation();
        const index = Number(this.dataset.idx);
        refStudentFiles.splice(index, 1);
        renderFileList();
        checkButtonState();
      });
    }

    const rightContainer = document.getElementById("fileListRight");
    const rightCount = document.getElementById("fileCountRight");
    rightContainer.innerHTML = "";
    if (refTeacherFile) {
      addfiles(null, [refTeacherFile], rightContainer);
      let rightRemoveButtons = rightContainer.querySelectorAll(".f-remove");
      for (let i = 0; i < rightRemoveButtons.length; i++) {
        rightRemoveButtons[i].addEventListener("click", function (event) {
          event.stopPropagation();
          refTeacherFile = null;
          renderFileList();
          checkButtonState();
        });
      }
    }
    if (rightCount) {
      rightCount.textContent = refTeacherFile ? "1 file selected" : "0 files";
    }
  }
}

function checkButtonState() {
  if (currentMode === "student") {
    const isValid = fileList.length >= 2;
    analyzeBtn.disabled = !isValid;
    analyzeBtn.setAttribute("aria-disabled", String(!isValid));
  } else if (currentMode === "database") {
    const isValid = fileList.length === 1;
    analyzeBtn.disabled = !isValid;
    analyzeBtn.setAttribute("aria-disabled", String(!isValid));
  } else {
    const isValid = Boolean(refTeacherFile && refStudentFiles.length >= 1);
    analyzeBtn.disabled = !isValid;
    analyzeBtn.setAttribute("aria-disabled", String(!isValid));
  }
}

function handleIncomingFiles(files, isRightZone = false) {
  if (currentMode === "student") {
    if (!isRightZone) {
      for (let i = 0; i < files.length; i++) {
        fileList.push(files[i]);
      }
    }
  } else if (currentMode === "database") {
    if (!isRightZone && files.length > 0) {
      fileList = [files[0]];
    }
  } else {
    if (isRightZone) {
      refTeacherFile = files[0];
    } else {
      for (let i = 0; i < files.length; i++) {
        refStudentFiles.push(files[i]);
      }
    }
  }
  renderFileList();
  checkButtonState();
}

function setupDropZone(dropZone, fileInput, isRightZone) {
  if (!dropZone || !fileInput) return;

  dropZone.addEventListener("click", function () {
    fileInput.click();
  });

  fileInput.addEventListener("change", function () {
    if (fileInput.files) {
      handleIncomingFiles(Array.from(fileInput.files), isRightZone);
    }
    fileInput.value = "";
  });

  const dragEvents = ["dragenter", "dragover", "dragleave", "drop"];
  for (let i = 0; i < dragEvents.length; i++) {
    dropZone.addEventListener(dragEvents[i], function (event) {
      event.preventDefault();
      event.stopPropagation();
    });
  }

  dropZone.addEventListener("dragover", function () {
    dropZone.parentElement.classList.add("dragover");
  });

  dropZone.addEventListener("dragleave", function () {
    dropZone.parentElement.classList.remove("dragover");
  });

  dropZone.addEventListener("drop", async function (event) {
    event.preventDefault();
    event.stopPropagation();
    dropZone.parentElement.classList.remove("dragover");

    const items = event.dataTransfer.items;
    const files = [];

    if (items && items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
        if (entry) {
          await processEntry(entry, files);
        } else {
          const file = items[i].getAsFile();
          if (file) files.push(file);
        }
      }
    } else if (event.dataTransfer.files) {
      for (let i = 0; i < event.dataTransfer.files.length; i++) {
        files.push(event.dataTransfer.files[i]);
      }
    }

    handleIncomingFiles(files, isRightZone);
  });
}

setupDropZone(dropZoneLeft, fileInputLeft, false);
setupDropZone(dropZoneRight, fileInputRight, true);


analyzeBtn.addEventListener("click", async function () {
  if (isRunning) return;

  if (currentMode === "student") {
    if (fileList.length < 2) return;
    sessionStorage.setItem("modeused", "students");

    isRunning = true;
    analyzeBtn.disabled = true;
    setProgressStep(2);
    showView(viewAnimation);
    document.getElementById("animTitle").textContent =
      "Comparing " + fileList.length + " assignments...";
    createAnimationDocs(fileList);

    aStage.classList.add("p-comparing", "p-scanning");
    aEngine.classList.add("active");

    let filesToProcess = [fileList[0], fileList[1]];
    localChunks = [];
    let filedetails = [];

    for (let i = 0; i < filesToProcess.length; i++) {
      const file = filesToProcess[i];
      let content = "";
      try {
        content = await file.text();
      } catch (error) {
        content = "Content of " + file.name;
      }
      rawTextMap[file.name] = content;
      const chunks = createChunksLinear(content, 100);
      for (let j = 0; j < chunks.length; j++) {
        chunks[j].grams = buildthegrams(chunks[j], 4);
      }
      localChunks[i] = chunks;

      const xyz = { filename: file.name, filesize: file.size, chunks: chunks };
      filedetails.push(xyz);
    }

    const token = localStorage.getItem("token");

    try {
      await fetch("http://localhost:8005/filedata/", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          filedetails: filedetails,
        }),
      });
    } catch (err) {
      console.error("Failed to save file data:", err);
    }

    const stageElements = aEngine.querySelectorAll(".ae-stage");
    const lines = aStage.querySelectorAll(".connection-line");
    const docs = aStage.querySelectorAll(".a-doc");
    const stageNames = [
      "Reading assignments...",
      "Extracting text...",
      "Creating linear chunks (100 words)...",
      "Generating 4-grams...",
      "Comparing sections (Jaccard similarity)...",
      "Detecting matching content...",
      "Generating final report...",
    ];
    const progressValues = [10, 25, 42, 58, 74, 90, 100];
    const stageDelays = [800, 900, 800, 900, 1000, 900, 600];

    for (let i = 0; i < stageElements.length; i++) {
      updateProgress(progressValues[i], stageNames[i]);
      stageElements[i].classList.add("active");
      if (i >= 3) {
        lines.forEach((line, idx) => {
          if (idx <= i - 3) {
            line.style.opacity = "0.6";
            line.style.animation = "dashflow 1.4s linear infinite";
          }
        });
        docs.forEach((doc, docIdx) => {
          const lines_in_doc = doc.querySelectorAll(".a-line");
          const lineIndex = i - 3;
          if (lines_in_doc[lineIndex] && lineIndex < lines_in_doc.length) {
            setTimeout(() => {
              lines_in_doc[lineIndex].classList.add("found", `hl-${(docIdx % 2) + 1}`);
            }, docIdx * 200);
          }
        });
      }
      await wait(stageDelays[i] || 700);
      stageElements[i].classList.remove("active");
      stageElements[i].classList.add("done");
    }

    const realScore = await applyalgo(filesToProcess, localChunks);
    aStage.classList.remove("p-scanning");
    aEngine.classList.remove("active");
    aEngine.classList.add("done");
    animStatusText.textContent = "Complete";
    animStatus.classList.add("done");
    await wait(700);

    displayResults(filesToProcess, realScore);
    setProgressStep(3);
    showView(viewResults);
  } 
  else if (currentMode === "database") {
    if (fileList.length === 0) return;
    sessionStorage.setItem("modeused", "database");

    isRunning = true;
    analyzeBtn.disabled = true;
    setProgressStep(2);
    showView(viewAnimation);

    const targetFile = fileList[0];
    document.getElementById("animTitle").textContent =
      "Checking " + targetFile.name + " against database...";
    createAnimationDocs([targetFile]);

    aStage.classList.add("p-comparing", "p-scanning");
    aEngine.classList.add("active");

    // 1. Read file, create 100-word chunks, and extract normalized 4-gram strings
    let content = "";
    try {
      content = await targetFile.text();
    } catch (error) {
      content = "Content of " + targetFile.name;
    }
    rawTextMap[targetFile.name] = content;

    const chunks = createChunksLinear(content, 100);
    const uniqueGramSet = new Set();

    for (let j = 0; j < chunks.length; j++) {
      chunks[j].grams = buildthegrams(chunks[j], 4);
      if (chunks[j].grams) {
        chunks[j].grams.forEach((g) => {
          const rawGram = Array.isArray(g) ? g.join(" ") : String(g);
          const normalized = rawGram
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, "")
            .trim()
            .replace(/\s+/g, " ");
          if (normalized) uniqueGramSet.add(normalized);
        });
      }
    }
    localChunks = [chunks];
    const allUserGrams = Array.from(uniqueGramSet);

    // 2. Send unique 4-grams to POST /database
    const token = localStorage.getItem("token");
    let dbResponseData = {
      commonChunks: [],
      gramToArticleIds: {},
      topics: [],
      topicMap: {},
    };

    try {
      const res = await fetch("http://localhost:8005/database", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ data: allUserGrams }),
      });
      const json = await res.json();
      
      if (json.success) {
        dbResponseData = json;
      } else {
        console.error("Database check error:", json.message);
      }
    } catch (error) {
      console.error("Database comparison failed:", error);
    }


    // console.log(dbResponseData)

    // 3. Run progress bar animation
    const stageElements = aEngine.querySelectorAll(".ae-stage");
    const lines = aStage.querySelectorAll(".connection-line");
    const docs = aStage.querySelectorAll(".a-doc");
    const stageNames = [
      "Reading assignment...",
      "Extracting text...",
      "Creating linear chunks (100 words)...",
      "Generating 4-grams...",
      "Querying database index...",
      "Matching topics...",
      "Generating final report...",
    ];
    const progressValues = [10, 25, 42, 58, 74, 90, 100];
    const stageDelays = [500, 500, 500, 600, 700, 600, 400];

    for (let i = 0; i < stageElements.length; i++) {
      updateProgress(progressValues[i], stageNames[i]);
      stageElements[i].classList.add("active");
      if (i >= 3) {
        lines.forEach((line, idx) => {
          if (idx <= i - 3) {
            line.style.opacity = "0.6";
            line.style.animation = "dashflow 1.4s linear infinite";
          }
        });
        docs.forEach((doc, docIdx) => {
          const lines_in_doc = doc.querySelectorAll(".a-line");
          const lineIndex = i - 3;
          if (lines_in_doc[lineIndex] && lineIndex < lines_in_doc.length) {
            setTimeout(() => {
              lines_in_doc[lineIndex].classList.add("found", `hl-${(docIdx % 2) + 1}`);
            }, docIdx * 200);
          }
        });
      }
      await wait(stageDelays[i] || 500);
      stageElements[i].classList.remove("active");
      stageElements[i].classList.add("done");
    }

    // 4. Compute similarity score and render results
    const similarityScore =
      allUserGrams.length > 0
        ? Math.round((dbResponseData.commonChunks.length / allUserGrams.length) * 100)
        : 0;

    const dbResultPayload = {
      fileName: targetFile.name,
      text: content,
      score: Math.min(100, Math.max(0, similarityScore)),
      totalGrams: allUserGrams.length,
      commonChunks: dbResponseData.commonChunks,
      gramToArticleIds: dbResponseData.gramToArticleIds,
      topics: dbResponseData.topics,
      topicMap: dbResponseData.topicMap,
    };

    aStage.classList.remove("p-scanning");
    aEngine.classList.remove("active");
    aEngine.classList.add("done");
    animStatusText.textContent = "Complete";
    animStatus.classList.add("done");
    await wait(500);

    renderDatabaseResults(dbResultPayload);
    try {
      sessionStorage.setItem("lastSessionMode", "database");
      sessionStorage.setItem("lastSessionResult", JSON.stringify(dbResultPayload));
    } catch (e) {
      console.error("SessionStorage save failed", e);
    }

    setProgressStep(3);
    showView(viewResults);
  } 
  else {
    sessionStorage.setItem("modeused", "teachers");

    if (!refTeacherFile || refStudentFiles.length === 0) return;
    isRunning = true;
    analyzeBtn.disabled = true;
    setProgressStep(2);
    showView(viewAnimation);
    document.getElementById("animTitle").textContent =
      "Comparing " + refStudentFiles.length + " student(s) with teacher reference...";

    const allRefFiles = [refTeacherFile, ...refStudentFiles];
    createAnimationDocs(allRefFiles);

    aStage.classList.add("p-comparing", "p-scanning");
    aEngine.classList.add("active");

    const stageNames = [
      "Reading teacher reference...",
      "Reading student assignments...",
      "Creating linear chunks (100 words)...",
      "Generating 4-grams...",
      "Comparing sections (Jaccard similarity)...",
      "Detecting matching content...",
      "Generating final report...",
    ];
    const progressValues = [10, 25, 42, 58, 74, 90, 100];
    const stageDelays = [800, 900, 800, 900, 1000, 900, 600];

    let teacherChunks = [];
    let studentChunksList = [];
    let results = [];

    updateProgress(progressValues[0], stageNames[0]);
    let tContent = "";
    try {
      tContent = await refTeacherFile.text();
    } catch (e) {
      tContent = "Content of " + refTeacherFile.name;
    }
    rawTextMap[refTeacherFile.name] = tContent;
    teacherChunks = createChunksLinear(tContent, 100);
    for (let j = 0; j < teacherChunks.length; j++) {
      teacherChunks[j].grams = buildthegrams(teacherChunks[j], 4);
    }
    await wait(stageDelays[0]);

    updateProgress(progressValues[1], stageNames[1]);
    for (let i = 0; i < refStudentFiles.length; i++) {
      const file = refStudentFiles[i];
      let sContent = "";
      try {
        sContent = await file.text();
      } catch (e) {
        sContent = "Content of " + file.name;
      }
      rawTextMap[file.name] = sContent;
      const chunks = createChunksLinear(sContent, 100);
      for (let j = 0; j < chunks.length; j++) {
        chunks[j].grams = buildthegrams(chunks[j], 4);
      }
      studentChunksList.push(chunks);
    }
    await wait(stageDelays[1]);

    const stageElements = aEngine.querySelectorAll(".ae-stage");
    const lines = aStage.querySelectorAll(".connection-line");
    const docs = aStage.querySelectorAll(".a-doc");

    for (let i = 2; i < stageElements.length; i++) {
      updateProgress(progressValues[i], stageNames[i]);
      stageElements[i].classList.add("active");
      if (i >= 3) {
        lines.forEach((line, idx) => {
          if (idx <= i - 3) {
            line.style.opacity = "0.6";
            line.style.animation = "dashflow 1.4s linear infinite";
          }
        });
        docs.forEach((doc, docIdx) => {
          const lines_in_doc = doc.querySelectorAll(".a-line");
          const lineIndex = i - 3;
          if (lines_in_doc[lineIndex] && lineIndex < lines_in_doc.length) {
            setTimeout(() => {
              lines_in_doc[lineIndex].classList.add("found", `hl-${(docIdx % 2) + 1}`);
            }, docIdx * 200);
          }
        });
      }
      await wait(stageDelays[i] || 700);
      stageElements[i].classList.remove("active");
      stageElements[i].classList.add("done");
    }

    for (let i = 0; i < refStudentFiles.length; i++) {
      updateProgress(
        74 + Math.round((i / refStudentFiles.length) * 20),
        "Comparing teacher with " + refStudentFiles[i].name + "..."
      );
      const filesToCompare = [refTeacherFile, refStudentFiles[i]];
      const chunksToCompare = [teacherChunks, studentChunksList[i]];

      const score = await applyalgo(filesToCompare, chunksToCompare);
      const commonGrams = getthecommongrams();

      const teacherText = rawTextMap[refTeacherFile.name] || "";
      const studentText = rawTextMap[refStudentFiles[i].name] || "";

      const { matchesA, matchesB } = reconstructMatchesFromGrams(
        teacherText,
        studentText,
        commonGrams,
        4
      );

      results.push({
        filenames: [refTeacherFile.name, refStudentFiles[i].name],
        teacherName: refTeacherFile.name,
        studentName: refStudentFiles[i].name,
        textA: teacherText,
        textB: studentText,
        filefirstmatches: matchesA,
        filesecondmatches: matchesB,
        similarwords: commonGrams.size,
        roundedscore: Math.round(Math.max(0, Math.min(100, score))),
        studentIndex: i + 1,
      });
      await wait(300);
    }

    updateProgress(100, "Generating final report...");
    await wait(700);

    aStage.classList.remove("p-scanning");
    aEngine.classList.remove("active");
    aEngine.classList.add("done");
    animStatusText.textContent = "Complete";
    animStatus.classList.add("done");
    await wait(700);

    displayTeacherStudentResults(results);
    setProgressStep(3);
    showView(viewResults);
  }

  isRunning = false;
  checkButtonState();
});



async function displayResults(files, score) {
  sessionStorage.setItem("showsthedisplayornot", true);
  const fileA = files[0];
  const fileB = files[1];

  const teacherView = document.getElementById("teacherResultsView");
  if (teacherView) teacherView.style.display = "none";

  const studentView = document.querySelector(".results-wrap");
  if (studentView) studentView.style.display = "flex";

  const textA = rawTextMap[fileA.name] || "No content extracted.";
  const textB = rawTextMap[fileB.name] || "No content extracted.";

  const roundedScore = Math.min(100, Math.max(0, Math.round(score)));
  const scoreElement = document.getElementById("resSimilarity");
  countUp(scoreElement, roundedScore);

  let commonGramsSet = getthecommongrams();
  const { matchesA, matchesB } = reconstructMatchesFromGrams(
    textA,
    textB,
    commonGramsSet
  );

  const firstChunkCount = localChunks[0] ? localChunks[0].length : 0;
  const secondChunkCount = localChunks[1] ? localChunks[1].length : 0;

  const result = {
    filenames: [fileA.name, fileB.name],
    filefirstmatches: matchesA,
    filesecondmatches: matchesB,
    similarwords: commonGramsSet.size,
    roundedscore: roundedScore,
    textA: textA,
    textB: textB,
    chunkCountA: firstChunkCount,
    chunkCountB: secondChunkCount,
  };

  try {
    const token = localStorage.getItem("token");
    if (token) {
      const addtoarr = [{ mode: "students" }, result];

      await fetch("http://localhost:8005/fileresult", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fileresult: addtoarr,
        }),
      });
      console.log("Result saved to database successfully");
    }
  } catch (err) {
    console.error("Failed to save result to database:", err);
  }

  renderUI(result);
  try {
    sessionStorage.setItem("lastSessionMode", "students");
    sessionStorage.setItem("lastSessionResult", JSON.stringify(result));
  } catch (e) {
    console.error("SessionStorage save failed", e);
  }
}

async function displayTeacherStudentResults(results) {
  if (!results || results.length === 0) {
    console.error("No results to display");
    return;
  }

  try {
    const arrtoallstudetscomparetoteacher = [{ mode: "teachers" }, ...results];
    const token = localStorage.getItem("token");

    if (!token) {
      console.error("No login token found");
    } else {
      const response = await fetch("http://localhost:8005/fileresult", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fileresult: arrtoallstudetscomparetoteacher,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save result");
      }

      console.log("Teacher results saved successfully", data);
    }
  } catch (err) {
    console.error("Failed to save result:", err);
  }

  renderUIforteachers(results);

  try {
    sessionStorage.setItem("lastSessionMode", "teachers");
    sessionStorage.setItem("lastSessionResult", JSON.stringify(results));
  } catch (e) {
    console.error("SessionStorage save failed", e);
  }
}

function renderUIforteachers(results) {
  const studentView = document.querySelector(".results-wrap");
  if (studentView) {
    studentView.style.display = "none";
  }

  let teacherView = document.getElementById("teacherResultsView");
  if (!teacherView) {
    teacherView = document.createElement("div");
    teacherView.id = "teacherResultsView";
    teacherView.className = "results-wrap-teacher";
    teacherView.innerHTML = `
      <div class="document-viewer">
        <div class="doc-header">
          <h2 class="doc-title" id="docTitle">Student Document</h2>
          <div class="doc-meta"><span>📄 Compared against Teacher Reference</span></div>
        </div>
        <div class="doc-content" id="docContent"></div>
      </div>
      <div class="sidebar">
        <div class="matched-sources">
          <h3>Student Files</h3>
          <p>Select a student to view their matches with the teacher.</p>
          <div class="source-list" id="sourceList"></div>
        </div>
        <div class="analysis-summary">
          <h3>Analysis Summary</h3>
          <div class="overall-score">
            <div class="score-value" id="overallScore">0%</div>
            <div class="score-label">Average Similarity</div>
            <div class="score-bar"><div class="score-fill" id="scoreFill" style="width: 0%"></div></div>
          </div>
          <div class="summary-stats">
            <div class="stat-row"><span class="stat-label">Matching Sections</span><span class="stat-value" id="matchingSections">0</span></div>
            <div class="stat-row"><span class="stat-label">Highest Match</span><span class="stat-value" id="referenceMatch">0%</span></div>
            <div class="stat-row"><span class="stat-label">Students Compared</span><span class="stat-value" id="sourcesCompared">0</span></div>
          </div>
        </div>
      </div>

      <button id="newAnalysisBtn" class="btn btn-primary res-action-btn" aria-label="Start a new plagiarism analysis">
      <svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 12a9 9 0 1 1-9-9"/>
        <polyline points="21 3 21 9 15 9"/>
      </svg>
      <span>New Analysis</span>
    </button>
    `;
    document.getElementById("viewResults").appendChild(teacherView);
  }

  teacherView.style.display = "grid";

  const sourceList = document.getElementById("sourceList");
  if (sourceList) {
    sourceList.innerHTML = "";

    results.forEach((result, index) => {
      const sourceItem = document.createElement("div");
      const colorClass = `source-${index + 1}`;
      sourceItem.className = `source-item ${colorClass}`;
      sourceItem.dataset.studentIndex = index;

      const fileName = result.studentName || `File ${index + 1}`;
      const matchCount = result.filesecondmatches ? result.filesecondmatches.length : 0;

      sourceItem.innerHTML = `
        <div class="source-icon">${index + 1}</div>
        <div class="source-info">
          <div class="source-name" title="${fileName}">${fileName}</div>
          <div class="source-count">${matchCount} matching sections</div>
        </div>
      `;

      sourceItem.addEventListener("click", () => {
        displayStudentDocument(result, index + 1);
        document
          .querySelectorAll(".source-item")
          .forEach((item) => item.classList.remove("active"));
        sourceItem.classList.add("active");
      });

      sourceList.appendChild(sourceItem);
    });
  }

  updateTeacherStats(results);

  if (results.length > 0) {
    const firstItem = sourceList.querySelector(".source-item");
    if (firstItem) {
      firstItem.classList.add("active");
      displayStudentDocument(results[0], 1);
    }
  }
}

function displayStudentDocument(result, colorIndex) {
  const docTitle = document.getElementById("docTitle");
  if (docTitle) {
    docTitle.textContent = result.studentName
      ? result.studentName.replace(/\.[^/.]+$/, "")
      : "Student Document";
  }

  const docContent = document.getElementById("docContent");
  if (docContent && result.textB) {
    docContent.innerHTML = highlightStudentText(
      result.textB,
      result.filesecondmatches,
      colorIndex
    );
  }
}

function highlightStudentText(studentText, matches, colorIndex) {
  if (!studentText) return "<p>No content</p>";
  if (!matches || matches.length === 0) {
    return "<p>" + escapeHTML(studentText).replace(/\n/g, "<br>") + "</p>";
  }

  const words = studentText.split(/\s+/);
  const positions = [];
  let pos = 0;

  for (let i = 0; i < words.length; i++) {
    positions.push(pos);
    pos += words[i].length + 1;
  }

  const intervals = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    if (match.startIndex >= 0 && match.endIndex <= words.length) {
      intervals.push({
        start: positions[match.startIndex],
        end: positions[match.endIndex - 1] + words[match.endIndex - 1].length,
        text: studentText.substring(
          positions[match.startIndex],
          positions[match.endIndex - 1] + words[match.endIndex - 1].length
        ),
      });
    }
  }

  intervals.sort((a, b) => a.start - b.start);

  let html = "";
  let cursor = 0;

  for (let i = 0; i < intervals.length; i++) {
    const interval = intervals[i];
    if (interval.start < cursor) continue;

    if (interval.start > cursor) {
      html += escapeHTML(studentText.substring(cursor, interval.start));
    }

    html += `<span class="highlight source-${colorIndex}">${escapeHTML(
      interval.text
    )}</span>`;
    cursor = interval.end;
  }

  if (cursor < studentText.length) {
    html += escapeHTML(studentText.substring(cursor));
  }

  return "<p>" + html.replace(/\n+/g, "</p><p>") + "</p>";
}

function updateTeacherStats(results) {
  let totalScore = 0;
  let totalMatches = 0;
  let maxScore = 0;

  results.forEach((result) => {
    totalScore += result.roundedscore || 0;
    totalMatches += result.filesecondmatches ? result.filesecondmatches.length : 0;
    if (result.roundedscore > maxScore) {
      maxScore = result.roundedscore;
    }
  });

  const avgScore = Math.round(totalScore / results.length);

  const scoreEl = document.getElementById("overallScore");
  const scoreFill = document.getElementById("scoreFill");
  const matchesEl = document.getElementById("matchingSections");
  const refMatchEl = document.getElementById("referenceMatch");
  const sourcesEl = document.getElementById("sourcesCompared");

  if (scoreEl) scoreEl.textContent = avgScore + "%";
  if (scoreFill) scoreFill.style.width = avgScore + "%";
  if (matchesEl) matchesEl.textContent = totalMatches;
  if (refMatchEl) refMatchEl.textContent = maxScore + "%";
  if (sourcesEl) sourcesEl.textContent = results.length;
}

// Render results for Database Mode with hover topic tooltips



function renderDatabaseResults(data) {
  const studentView = document.querySelector(".results-wrap");
  if (studentView) studentView.style.display = "none";

  let teacherView = document.getElementById("teacherResultsView");
  if (!teacherView) {
    teacherView = document.createElement("div");
    teacherView.id = "teacherResultsView";
    teacherView.className = "results-wrap-teacher";
    teacherView.innerHTML = `
      <div class="document-viewer">
        <div class="doc-header">
          <h2 class="doc-title" id="docTitle">Document</h2>
          <div class="doc-meta"><span>Hover over highlighted text to see matched database topic</span></div>
        </div>
        <div class="doc-content" id="docContent"></div>
      </div>
      <div class="sidebar">
        <div class="matched-sources">
          <h3>Matched Topics</h3>
          <p>Topics found in the corpus database.</p>
          <div class="source-list" id="sourceList"></div>
        </div>
        <div class="analysis-summary">
          <h3>Analysis Summary</h3>
          <div class="overall-score">
            <div class="score-value" id="overallScore">0%</div>
            <div class="score-label">Database Similarity</div>
            <div class="score-bar"><div class="score-fill" id="scoreFill" style="width: 0%"></div></div>
          </div>
          <div class="summary-stats">
            <div class="stat-row"><span class="stat-label">Matched 4-Grams</span><span class="stat-value" id="matchingSections">0</span></div>
            <div class="stat-row"><span class="stat-label">Topics Matched</span><span class="stat-value" id="referenceMatch">0</span></div>
            <div class="stat-row"><span class="stat-label">Total 4-Grams</span><span class="stat-value" id="sourcesCompared">0</span></div>
          </div>
        </div>
      </div>
      <button id="newAnalysisBtn" class="btn btn-primary res-action-btn" aria-label="Start a new plagiarism analysis">
        <svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 1 1-9-9"/>
          <polyline points="21 3 21 9 15 9"/>
        </svg>
        <span>New Analysis</span>
      </button>
    `;
    document.getElementById("viewResults").appendChild(teacherView);
  }

  teacherView.style.display = "grid";

  const docTitle = document.getElementById("docTitle");
  if (docTitle) {
    docTitle.textContent = data.fileName.replace(/\.[^/.]+$/, "");
  }

  // 1. Assign each topic its matching sidebar color class (source-1 to source-4)
  const topicColorMap = {};
  if (data.topics) {
    data.topics.forEach((topic, idx) => {
      topicColorMap[topic.title] = `source-${(idx % 4) + 1}`;
    });
  }

  // 2. Map each matched 4-gram -> Topic Title(s)
  const gramToTopic = {};
  for (const gram of data.commonChunks) {
    const ids = data.gramToArticleIds[gram] || [];
    const titles = ids.map((id) => data.topicMap[id]).filter(Boolean);
    gramToTopic[gram] = titles.length > 0 ? titles.join(", ") : "Database Match";
  }

  // 3. Pass topicColorMap into the highlighter
  const docContent = document.getElementById("docContent");
  if (docContent) {
    docContent.innerHTML = highlightDatabaseTextWithTopics(
      data.text,
      gramToTopic,
      topicColorMap
    );
  }

  // Populate Matched Topics list in the right sidebar
  const sourceList = document.getElementById("sourceList");
  if (sourceList) {
    sourceList.innerHTML = "";
    if (!data.topics || data.topics.length === 0) {
      sourceList.innerHTML =
        "<p style='padding:8px; opacity:0.7;'>No matching topics found.</p>";
    } else {
      data.topics.forEach((topic, idx) => {
        const item = document.createElement("div");
        item.className = `source-item source-${(idx % 4) + 1}`;
        item.innerHTML = `
          <div class="source-icon">${idx + 1}</div>
          <div class="source-info">
            <div class="source-name" title="${escapeHTML(topic.title)}">${escapeHTML(
          topic.title
        )}</div>
            <div class="source-count">${escapeHTML(
              topic.source || "Corpus Database"
            )}</div>
          </div>
        `;
        sourceList.appendChild(item);
      });
    }
  }

  // Update summary numbers
  if (document.getElementById("overallScore")) {
    document.getElementById("overallScore").textContent = data.score + "%";
  }
  if (document.getElementById("scoreFill")) {
    document.getElementById("scoreFill").style.width = data.score + "%";
  }
  if (document.getElementById("matchingSections")) {
    document.getElementById("matchingSections").textContent = data.commonChunks.length;
  }
  if (document.getElementById("referenceMatch")) {
    document.getElementById("referenceMatch").textContent = data.topics.length;
  }
  if (document.getElementById("sourcesCompared")) {
    document.getElementById("sourcesCompared").textContent = data.totalGrams;
  }
}


function highlightDatabaseTextWithTopics(text, gramToTopic, topicColorMap = {}) {
  if (!text) return "<p>No content</p>";

  const wordTokens = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const clean = match[0].toLowerCase().replace(/[^a-z0-9]/g, "");
    wordTokens.push({
      raw: match[0],
      clean,
      start: match.index,
      end: match.index + match[0].length,
      topic: null,
    });
  }

  const validWords = wordTokens.filter((w) => w.clean.length > 0);
  for (let i = 0; i <= validWords.length - 4; i++) {
    const gram = [
      validWords[i].clean,
      validWords[i + 1].clean,
      validWords[i + 2].clean,
      validWords[i + 3].clean,
    ].join(" ");

    if (gramToTopic[gram]) {
      for (let k = i; k < i + 4; k++) {
        if (!validWords[k].topic) {
          validWords[k].topic = gramToTopic[gram];
        }
      }
    }
  }

  let html = "";
  let cursor = 0;
  let i = 0;

  while (i < validWords.length) {
    if (validWords[i].topic) {
      const topic = validWords[i].topic;
      const startPos = validWords[i].start;
      let j = i;
      while (j + 1 < validWords.length && validWords[j + 1].topic === topic) {
        j++;
      }
      const endPos = validWords[j].end;

      // Look up this topic's color class (if a 4-gram matched 2 topics, use the first topic's color)
      const primaryTopic = topic.split(", ")[0];
      const colorClass = topicColorMap[primaryTopic] || "source-1";

      html += escapeHTML(text.slice(cursor, startPos));
      html += `<span class="highlight ${colorClass}" title="Matched Topic: ${escapeHTML(
        topic
      )}">${escapeHTML(text.slice(startPos, endPos))}</span>`;
      cursor = endPos;
      i = j + 1;
    } else {
      i++;
    }
  }

  html += escapeHTML(text.slice(cursor));
  return "<p>" + html.replace(/\n+/g, "</p><p>") + "</p>";
}
function highlightMatches(text, matches) {
  if (!text || !matches || matches.length === 0) {
    return "<p>" + escapeHTML(text).replace(/\n/g, "<br>") + "</p>";
  }
  const words = text.split(/\s+/);
  const positions = [];
  let position = 0;
  for (let i = 0; i < words.length; i++) {
    positions.push(position);
    position += words[i].length + 1;
  }
  const intervals = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    if (match.startIndex >= 0 && match.endIndex <= words.length) {
      intervals.push({
        start: positions[match.startIndex],
        end: positions[match.endIndex - 1] + words[match.endIndex - 1].length,
      });
    }
  }
  intervals.sort(function (a, b) {
    return a.start - b.start;
  });

  let html = "";
  let cursor = 0;
  for (let i = 0; i < intervals.length; i++) {
    const interval = intervals[i];
    if (interval.start < cursor) continue;
    html += escapeHTML(text.slice(cursor, interval.start));
    html +=
      '<span class="highlight-match">' +
      escapeHTML(text.slice(interval.start, interval.end)) +
      "</span>";
    cursor = interval.end;
  }
  html += escapeHTML(text.slice(cursor));
  return "<p>" + html.replace(/\n+/g, "</p><p>") + "</p>";
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function reconstructMatchesFromGrams(
  textA,
  textB,
  commonGramsSet,
  gramSize = 4
) {
  if (!textA || !textB) return { matchesA: [], matchesB: [] };

  const wordsA = textA.trim().split(/\s+/);
  const wordsB = textB.trim().split(/\s+/);

  const cleanA = wordsA.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const cleanB = wordsB.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ""));

  const normalizedGrams = new Set();
  if (commonGramsSet instanceof Set) {
    commonGramsSet.forEach((item) => {
      const str = Array.isArray(item)
        ? item.join(" ")
        : String(item).trim().toLowerCase();
      normalizedGrams.add(str);
    });
  } else if (Array.isArray(commonGramsSet)) {
    commonGramsSet.forEach((item) => {
      const str = Array.isArray(item)
        ? item.join(" ")
        : String(item).trim().toLowerCase();
      normalizedGrams.add(str);
    });
  }

  const mapB = new Map();
  for (let j = 0; j <= cleanB.length - gramSize; j++) {
    const gramB = cleanB.slice(j, j + gramSize).join(" ");
    if (!gramB || gramB.includes("  ")) continue;
    if (!mapB.has(gramB)) mapB.set(gramB, []);
    mapB.get(gramB).push(j);
  }

  const visitedA = new Array(wordsA.length).fill(false);
  const visitedB = new Array(wordsB.length).fill(false);
  const matchesA = [];
  const matchesB = [];

  for (let i = 0; i <= cleanA.length - gramSize; i++) {
    if (visitedA[i]) continue;

    const currentGram = cleanA.slice(i, i + gramSize).join(" ");

    if (normalizedGrams.has(currentGram) && mapB.has(currentGram)) {
      const matchIndicesB = mapB.get(currentGram);
      let bestK = 0;
      let bestBIndex = -1;

      for (const j of matchIndicesB) {
        let k = 0;
        while (
          i + k < cleanA.length &&
          j + k < cleanB.length &&
          cleanA[i + k] !== "" &&
          cleanA[i + k] === cleanB[j + k]
        ) {
          k++;
        }
        if (k > bestK) {
          bestK = k;
          bestBIndex = j;
        }
      }

      if (bestK >= gramSize) {
        let isBVisited = false;
        for (let v = bestBIndex; v < bestBIndex + bestK; v++) {
          if (visitedB[v]) {
            isBVisited = true;
            break;
          }
        }

        if (!isBVisited) {
          for (let v = i; v < i + bestK; v++) visitedA[v] = true;
          for (let v = bestBIndex; v < bestBIndex + bestK; v++) visitedB[v] = true;

          matchesA.push({
            phrase: wordsA.slice(i, i + bestK).join(" "),
            startIndex: i,
            endIndex: i + bestK,
            length: bestK,
          });
          matchesB.push({
            phrase: wordsB.slice(bestBIndex, bestBIndex + bestK).join(" "),
            startIndex: bestBIndex,
            endIndex: bestBIndex + bestK,
            length: bestK,
          });
        }
        i += bestK - 1;
      }
    }
  }

  return { matchesA, matchesB };
}

async function loadLastSessionstudents() {
  const token = localStorage.getItem("token");

  try {
    const response = await fetch("http://localhost:8005/fileresult", {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const resp = await response.json();

    if (
      resp &&
      resp.length > 0 &&
      resp[0].filesprocesed &&
      resp[0].filesprocesed.length > 0
    ) {
      const person = resp[0];
      const lastResult = person.filesprocesed[person.filesprocesed.length - 1];

      const teacherView = document.getElementById("teacherResultsView");
      if (teacherView) teacherView.style.display = "none";
      const studentView = document.querySelector(".results-wrap");
      if (studentView) studentView.style.display = "flex";

      setProgressStep(3);
      showView(viewResults);
      if (lastResult[0].mode == "students") {
        renderUI(lastResult[1]);
      }
      console.log("Loaded last session from database successfully");
    }
  } catch (err) {
    console.error("Failed to load last session:", err);
  }
}

export function renderUI(result) {
  const roundedScore = result.roundedscore;

  const scoreElement = document.getElementById("resSimilarity");
  if (scoreElement) countUp(scoreElement, roundedScore);

  const fileAName = result.filenames[0];
  const fileBName = result.filenames[1];

  if (document.getElementById("pairLeft"))
    document.getElementById("pairLeft").textContent = fileAName;
  if (document.getElementById("pairRight"))
    document.getElementById("pairRight").textContent = fileBName;
  if (document.getElementById("panelAName"))
    document.getElementById("panelAName").textContent = fileAName;
  if (document.getElementById("panelBName"))
    document.getElementById("panelBName").textContent = fileBName;

  const typeA = getFileType(fileAName);
  const typeB = getFileType(fileBName);
  if (document.getElementById("panelAFmt"))
    document.getElementById("panelAFmt").textContent = typeA.label;
  if (document.getElementById("panelBFmt"))
    document.getElementById("panelBFmt").textContent = typeB.label;

  const textA = result.textA || "No content extracted.";
  const textB = result.textB || "No content extracted.";

  if (document.getElementById("panelABody")) {
    document.getElementById("panelABody").innerHTML = highlightMatchesInText(
      textA,
      result.filefirstmatches
    );
  }
  if (document.getElementById("panelBBody")) {
    document.getElementById("panelBBody").innerHTML = highlightMatchesInText(
      textB,
      result.filesecondmatches
    );
  }

  if (document.getElementById("mFiles"))
    document.getElementById("mFiles").textContent = result.filenames.length;
  if (document.getElementById("mMatching"))
    document.getElementById("mMatching").textContent = result.similarwords;

  let different = 0;
  if (roundedScore < 100) {
    different = 10 - Math.ceil(roundedScore / 10);
    if (different < 1) different = 1;
  }
  if (document.getElementById("mDifferent"))
    document.getElementById("mDifferent").textContent = different;
  if (document.getElementById("mPhrases"))
    document.getElementById("mPhrases").textContent = Math.round(roundedScore * 0.5);

  if (document.getElementById("diffList")) {
    document.getElementById("diffList").innerHTML =
      "<li>File 1 has <b>" +
      (result.chunkCountA || 0) +
      " chunks</b> (100 words per chunk).</li>" +
      "<li>File 2 has <b>" +
      (result.chunkCountB || 0) +
      " chunks</b> (100 words per chunk).</li>" +
      "<li>Calculated Jaccard similarity across all 4-gram sets: <b>" +
      roundedScore +
      "%</b>.</li>";
  }

  if (document.getElementById("matchList")) {
    document.getElementById("matchList").innerHTML =
      "<li>Processed using sliding 4-gram overlapping windows.</li>" +
      "<li>" +
      (roundedScore > 20
        ? "Significant matching phrases detected."
        : "Low phrase similarity across sections.") +
      "</li>";
  }
}

async function loadLastSessionsteachers() {
  const getemail = localStorage.getItem("userEmail");
  if (!getemail) return;

  try {
    const response = await fetch(
      `https://checkassign-assignment-plagiarism.onrender.com/fileresult?email=${encodeURIComponent(
        getemail
      )}`
    );
    const resp = await response.json();

    if (
      resp &&
      resp.length > 0 &&
      resp[0].filesprocesed &&
      resp[0].filesprocesed.length > 0
    ) {
      const person = resp[0];
      const lastResult = person.filesprocesed[person.filesprocesed.length - 1];

      const teacherView = document.getElementById("teacherResultsView");
      if (teacherView) teacherView.style.display = "none";
      const studentView = document.querySelector(".results-wrap");
      if (studentView) studentView.style.display = "flex";

      setProgressStep(3);
      showView(viewResults);
      if (lastResult[0].mode == "teachers") {
        let arrtocheck = [];
        for (let x = 1; x < lastResult.length; x++) {
          arrtocheck.push(lastResult[x]);
        }
        renderUIforteachers(arrtocheck);
      }
      console.log("Loaded last session from database successfully");
    }
  } catch (err) {
    console.error("Failed to load last session:", err);
  }
}

// Restore last session on page refresh
const savedMode = sessionStorage.getItem("lastSessionMode");
const savedResult = sessionStorage.getItem("lastSessionResult");

if (savedMode && savedResult) {
  try {
    const parsedResult = JSON.parse(savedResult);
    if (savedMode === "students") {
      const teacherView = document.getElementById("teacherResultsView");
      if (teacherView) teacherView.style.display = "none";
      const studentView = document.querySelector(".results-wrap");
      if (studentView) studentView.style.display = "flex";

      setProgressStep(3);
      showView(viewResults);
      renderUI(parsedResult);
    } else if (savedMode === "teachers") {
      const studentView = document.querySelector(".results-wrap");
      if (studentView) studentView.style.display = "none";

      setProgressStep(3);
      showView(viewResults);
      renderUIforteachers(parsedResult);
    } else if (savedMode === "database") {
      setProgressStep(3);
      showView(viewResults);
      renderDatabaseResults(parsedResult);
    }
  } catch (err) {
    console.error("Failed to load session from sessionStorage:", err);
    initializeDefaultView();
  }
} else {
  initializeDefaultView();
}

function initializeDefaultView() {
  isRunning = false;
  fileList = [];
  refStudentFiles = [];
  refTeacherFile = null;
  localChunks = [];
  rawTextMap = {};

  const stages = aEngine.querySelectorAll(".ae-stage");
  for (let i = 0; i < stages.length; i++) {
    stages[i].className = "ae-stage";
  }

  aEngine.className = "a-engine";
  aStage.className = "anim-stage";
  animStatus.className = "anim-status";
  animStatusText.textContent = "Running";

  const docs = aStage.querySelectorAll(".a-doc");
  docs.forEach((doc) => doc.remove());

  const lines = aStage.querySelectorAll(".connection-line");
  lines.forEach((line) => line.remove());

  const teacherView = document.getElementById("teacherResultsView");
  if (teacherView) teacherView.style.display = "none";
  const studentView = document.querySelector(".results-wrap");
  if (studentView) studentView.style.display = "flex";

  renderFileList();
  checkButtonState();
  setProgressStep(1);
  showView(viewUpload);
}

// Reset analysis button delegation
document.addEventListener("click", function (event) {
  const btn = event.target.closest("#newAnalysisBtn");

  if (btn) {
    event.preventDefault();

    sessionStorage.removeItem("lastSessionMode");
    sessionStorage.removeItem("lastSessionResult");
    sessionStorage.removeItem("modeused");
    sessionStorage.removeItem("showsthedisplayornot");

    isRunning = false;
    fileList = [];
    refStudentFiles = [];
    refTeacherFile = null;
    localChunks = [];
    rawTextMap = {};

    const stages = aEngine.querySelectorAll(".ae-stage");
    for (let i = 0; i < stages.length; i++) {
      stages[i].className = "ae-stage";
    }

    aEngine.className = "a-engine";
    aStage.className = "anim-stage";
    animStatus.className = "anim-status";
    animStatusText.textContent = "Running";

    const docs = aStage.querySelectorAll(".a-doc");
    docs.forEach((doc) => doc.remove());

    const lines = aStage.querySelectorAll(".connection-line");
    lines.forEach((line) => line.remove());

    const teacherView = document.getElementById("teacherResultsView");
    if (teacherView) teacherView.style.display = "none";

    const studentView = document.querySelector(".results-wrap");
    if (studentView) studentView.style.display = "flex";

    renderFileList();
    checkButtonState();
    setProgressStep(1);
    showView(viewUpload);

    window.location.href = "../templates/checkAssign.html";
  }
});

setProgressStep(1);
checkButtonState();