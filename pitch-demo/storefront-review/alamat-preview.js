"use strict";
const query=new URLSearchParams(location.hash.slice(1)), shopId=query.get("shop");
const source=Object.hasOwn(stores,shopId)?stores[shopId]:null;
const state=query.get("state"), root=document.querySelector("#screen"), back=document.querySelector("#back");
const seededEmail="aina@example.test";
const legacyHomeCode="ALM-28A";
const sampleAddress={label:"Home",street:"28A Jalan Laman Contoh 3, Taman Laman Contoh",unit:"",postcode:"43000",city:"Kajang",state:"Selangor",notes:"Approach gate 28A via Lorong Laman Contoh.",code:"ALM-28"};
const accountsKey="alamat.connect.profiles.v1", sessionKey="alamat.connect.demo-session.v1";
let temiang;
let profiles=read(localStorage,accountsKey,[]);
if(!profiles.some(p=>p.email===seededEmail)){
 const old=read(localStorage,"alamat.preview.addressbook.aina.v1",[]);
 profiles.push({name:"Aina",email:seededEmail,addresses:[...(Array.isArray(old)?old:[]).filter(a=>a&&typeof a.street==="string"&&![sampleAddress.code,legacyHomeCode].includes(a.code)),sampleAddress]});
 writeProfiles();
}
let activeEmail=read(localStorage,sessionKey,null), candidate=null, selected=null;
let checkoutAddress=null;
function writeProfiles(){localStorage.setItem(accountsKey,JSON.stringify(profiles))}
function active(){return profiles.find(p=>p.email===activeEmail)}
function savedAddresses(person) {
 return temiang && person.email === seededEmail ? [temiang.address, ...person.addresses] : person.addresses;
}
function matchesTemiang(address){
 if(!temiang || !address)return false;
 const normalize=value=>String(value ?? "").toLowerCase().replace(/[\s,]+/g," ").trim();
 return ["street","unit","postcode","city","state"].every(field=>
   normalize(address[field])===normalize(temiang.address[field]));
}
function selectedWaypoint(){
 return matchesTemiang(selected) && (selected===checkoutAddress || selected.code===temiang.address.code)
   ? temiang.waypoint : null;
}
async function loadTemiangDemo() {
 const [data, riderDemo] = await Promise.all([readLocalDemoJson("temiang-demo.json"), loadTemiangRiderDemo()]);
 const { street, postcode, city, state: region } = data?.address ?? {};
 if (!riderDemo || typeof street !== "string" || !street.trim() ||
     typeof city !== "string" || !city.trim() || typeof postcode !== "string" ||
     !/^\d{5}$/.test(postcode) || !states.includes(region)) return null;
 return {
   address: { label: "Temiang demo", street, unit: "", postcode, city, state: region, code: "ALM-TEMIANG" },
   ...riderDemo
 };
}
function screen(title,body){
 root.innerHTML='<article class="panel"><h1>'+escapeText(title)+'</h1>'+body+'</article>';document.title=title+" · Alamat";setFocus();
}
function returnToShop(result,more={}){
 location.replace(at(source.file,{state,result,...more}));
}
function error(message){document.querySelector("#error").textContent=message}
function entry(){
 const resident=active();
 if(resident){
  const hasDemoHome=resident.email===seededEmail && resident.addresses.some(isDemoHome);
  const detail=hasDemoHome ? 'Alamat Code <code>'+escapeText(sampleAddress.code)+'</code>' : escapeText(resident.email);
  screen("Use your Alamat account",'<p>Choose a delivery address for '+source.name+'.</p><div class="state"><strong>'+escapeText(resident.name)+'</strong><br>'+detail+'</div>'+button("Continue as "+resident.name,"addresses","primary")+button("Enter a delivery address","checkout-address","secondary full"));return;
 }
 checkoutAddressForm();
}
function checkoutAddressForm(){
 const address=checkoutAddress ?? temiang?.address;
 const pin=temiang?.waypoint;
 screen("Delivery address", `<form id="checkout-address" class="form">
   ${addressFields(address)}
   ${pin ? `<p id="checkout-pin" class="help wide"${matchesTemiang(address) ? "" : " hidden"}>Demo entrance pin · ${escapeText(pin.latitude)}, ${escapeText(pin.longitude)}</p>` : ""}
   <p class="help wide">Use fictional details in this preview.</p>
   <div role="alert" id="error" class="error wide"></div>
   <button class="primary wide">Continue</button>
 </form>${button("Use a saved address",active() ? "addresses" : "signin","textbutton")}`);
}
function signInForm(draft={}){
 const email=draft.email ?? seededEmail;
 screen("Sign in to Alamat",'<p>Use your Alamat email for this checkout.</p><form id="identity" class="form">'+
   input("Email address","email",'required type="email" maxlength="120" autocomplete="email" value="'+escapeText(email)+'"')+
   '<p class="help wide">Use fictional details in this preview.</p><div role="alert" id="error" class="error wide"></div><button class="primary wide">Continue</button></form>'+
   button("Enter a delivery address","checkout-address","textbutton"));
}
function verification(){
 screen("Verify your email",'<p>Continue as <strong>'+escapeText(candidate.email)+'</strong>.</p><form id="verify" class="form">'+input("Verification code","code",'inputmode="numeric" required maxlength="6" autocomplete="one-time-code"')+
   '<p class="help wide">Planning preview · use <strong>123456</strong>.</p><div role="alert" id="error" class="error wide"></div><button class="primary wide">Sign in</button></form>'+button("Back","back-identity","textbutton"));
}
function addresses(msg=""){
 const person=active();
 if(!person){entry();return}
 const saved=savedAddresses(person);
 if(!saved.includes(selected))selected=null;

 const list=saved.map((address,index)=>`
   <label class="choice saved-address-choice">
     <input type="radio" name="delivery-address" value="${index}"${address===selected ? " checked" : ""}>
     <span class="address"><b>${escapeText(address.label)}</b><small>${escapeText(addressText(address))}</small></span>
   </label>`).join("");

 deliverySettings(`<div>
   <fieldset class="saved-addresses">
     <legend>Choose a delivery address</legend>
     ${list || '<p class="help">Your address book is empty.</p>'}
   </fieldset>
   ${button("Add a new address","new",list ? "secondary full" : "primary")}
   ${button("Use an Alamat Code","lookup","textbutton")}
 </div>`,msg);
}
function checkoutSharing(){
 selected=checkoutAddress;
 deliverySettings(`<div>
   <h2>Delivery address</h2>
   <p class="address">${escapeText(addressText(checkoutAddress))}</p>
   ${button("Edit address","checkout-address","textbutton")}
 </div>`);
}
function deliverySettings(addressSummary,msg=""){
 screen("Delivery address and sharing", `<p>For your order at <strong>${source.name}</strong>.</p>
   ${msg ? `<div class="state" role="status">${escapeText(msg)}</div>` : ""}
   <div class="delivery-settings">
     ${addressSummary}
     <section class="delivery-sharing" aria-labelledby="delivery-sharing-title">
       <h2 id="delivery-sharing-title">Share for this order?</h2>
       <div id="rider-sharing-options"></div>
       ${button("Approve and return to "+source.name,"approve")}
     </section>
   </div>`);
 renderSharingOptions();
}
function addressFields(address={}){
 const value=field=>escapeText(address[field] ?? "");
 return input("Street address","street",'required maxlength="180" autocomplete="address-line1" value="'+value("street")+'"')+
   input("Unit or floor (optional)","unit",'maxlength="60" autocomplete="address-line2" value="'+value("unit")+'"')+
   '<label class="field">Postcode<input name="postcode" required pattern="[0-9]{5}" maxlength="5" title="Enter a five-digit postcode" inputmode="numeric" autocomplete="postal-code" value="'+value("postcode")+'"></label>'+
   '<label class="field">City<input name="city" required maxlength="70" autocomplete="address-level2" value="'+value("city")+'"></label>'+
   '<label class="field wide">State or federal territory<select name="state" required autocomplete="address-level1"><option value="">Choose a state or territory</option>'+
   states.map(s=>'<option'+(s===address.state?' selected':'')+'>'+s+'</option>').join("")+'</select></label>';
}
function formAddress(){
 screen("Add a new address",'<p>Save this address in your Alamat account.</p><form id="address" class="form">'+
   input("Address label","label",'required maxlength="40" placeholder="Home or Office"')+
   addressFields()+
   '<label class="field wide">Rider directions (optional)<textarea name="notes" maxlength="240" rows="2" placeholder="Which gate should the rider use?"></textarea></label><div id="error" role="alert" class="error wide"></div><button class="primary wide">Save to Alamat</button></form>'+button("Back to addresses","addresses","textbutton"));
}
function lookup(){
 const example=activeEmail===seededEmail ? sampleAddress.code : "";
 const fieldOptions=example ? 'required placeholder="'+escapeText(example)+'"' : "required";
 screen("Use an Alamat Code",'<p>Select a saved address in your account by its code.</p><form id="code-search" class="form">'+input("Alamat Code","code",fieldOptions)+'<div id="error" role="alert" class="error wide"></div><button class="primary wide">Find address</button></form>'+button("Back to addresses","addresses","textbutton"));
}
function isDemoHome(address){
 return address && Object.entries(sampleAddress).every(([field,value])=>
   field==="code" ? address.code===value || address.code===legacyHomeCode : address[field]===value);
}
function isGateFixture(){
 return activeEmail===seededEmail && isDemoHome(selected);
}
function addressCode(address){
 return activeEmail===seededEmail && isDemoHome(address) ? sampleAddress.code : address?.code;
}
function checkoutIsPending(){
 return source && state && state===read(sessionStorage,merchantSessionKey(shopId),{})?.pending;
}
function renderSharingOptions(){
 const options=root.querySelector("#rider-sharing-options");
 root.querySelector('[data-action="approve"]').disabled=!selected;
 if(!selected){
   options.innerHTML='<p>Choose an address to see what you can share with the rider.</p>';
   return;
 }
 const waypoint = selectedWaypoint();
 const streetView = waypoint ? temiang.streetView : null;
 const gate=isGateFixture();
 const choices = waypoint ? `
   <label class="scope"><input id="entrance" type="checkbox"><span><b>Share demo map pin</b><small>${escapeText(waypoint.area)}. The rider can open this waypoint in Google Maps.</small></span></label>
   ${streetView ? `<label class="scope"><input id="photo" type="checkbox" disabled><span><b>Share Street View photo</b><small>Include the Google Street View capture of house ${escapeText(streetView.houseNumber)}.</small></span></label>` : ""}` : gate ? `
   <label class="scope"><input id="entrance" type="checkbox" checked><span><b>Entrance and directions</b><small>Gate 28A and the approach from Lorong Laman Contoh.</small></span></label>` :
   '<p class="help">This address has no verified entrance or photo in the demo.</p>';
 const oneTime=selected===checkoutAddress;
 const label=oneTime ? "Delivery address" : "Saved address";
 const privacy=oneTime ? "Your full address stays private." : "Your full address, phone number and Alamat Code stay private.";
 options.innerHTML=`<section class="private-card" aria-label="${label}">
     <div class="private-card-head"><strong>${label}</strong><button type="button" class="private-toggle" data-action="private" aria-expanded="false" aria-controls="private-address">Show personal details</button></div>
     <div id="private-address" class="address" hidden></div>
     <small>${privacy}</small>
   </section>
   <fieldset class="rider-permissions"><legend>Share with the rider</legend>${choices}</fieldset>
   <div class="rider-summary" role="status"><strong>Rider preview</strong><p id="rider-summary-text"></p></div>`;
 updateRiderSummary();
}
function togglePrivateDetails(control){
 const details=document.querySelector("#private-address");
 const opening=details.hidden;
 details.replaceChildren();
 if(opening){
   for(const text of [selected.label,addressText(selected),selected.notes,addressCode(selected)].filter(Boolean)){
     const row=document.createElement("p");
     row.textContent=text;
     details.append(row);
   }
 }
 details.hidden=!opening;
 control.setAttribute("aria-expanded",String(opening));
 control.textContent=opening?"Hide personal details":"Show personal details";
}
function updateRiderSummary(){
 const entrance=document.querySelector("#entrance");
 const photo=document.querySelector("#photo");
 if(photo){
   photo.disabled=!entrance.checked;
   if(photo.disabled)photo.checked=false;
 }
 let summary="The rider can see the pass status. Your location stays private.";
 if(entrance?.checked){
   const waypoint = selectedWaypoint();
   if (waypoint) summary = `The rider can open the approved map pin in ${waypoint.area}.${photo?.checked ? " The Street View photo is included." : ""}`;
   else summary = "Gate 28A and approach directions.";
 }
 document.querySelector("#rider-summary-text").textContent=summary;
}
document.addEventListener("change",event=>{
 if(event.target.matches('input[name="delivery-address"]')){
   const person=active();
   selected=person ? savedAddresses(person)[Number(event.target.value)] : null;
   renderSharingOptions();
 }else if(event.target.closest(".rider-permissions")){
   updateRiderSummary();
 }
});
function approve(){
 if(!selected||(selected!==checkoutAddress&&!active())||!checkoutIsPending())return;
 const ref=uid();
 const entranceApproved = document.querySelector("#entrance")?.checked === true;
 const gateFixture = entranceApproved && isGateFixture();
 const waypoint = entranceApproved ? selectedWaypoint() : null;
 const streetView = waypoint && document.querySelector("#photo")?.checked ? temiang.streetView : null;
 const approval={
   ref, gateFixture, photoAllowed: Boolean(streetView),
   alamatCodeLinked: typeof selected.code === "string" && Boolean(selected.code.trim()),
   ...(waypoint ? { waypoint } : {}),
   ...(streetView ? { streetView } : {})
 };
 localStorage.setItem(checkoutApprovalKey(shopId,state),JSON.stringify(approval));
 returnToShop("approved",{ref,label:selected.label});
}
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-action]");if(!b)return;
 switch(b.dataset.action){
  case "signin":signInForm();break;
  case "checkout-address":checkoutAddressForm();break;
  case "back-identity":signInForm(candidate);break;
  case "addresses":addresses();break;
  case "new":formAddress();break;
  case "lookup":lookup();break;
  case "private":togglePrivateDetails(b);break;
  case "approve":approve();break;
 }
});
document.addEventListener("input",event=>{
 const form=event.target.closest("#checkout-address");
 const pin=form?.querySelector("#checkout-pin");
 if(pin)pin.hidden=!matchesTemiang(Object.fromEntries(new FormData(form)));
});
document.addEventListener("submit",e=>{
 e.preventDefault();const form=e.target,fd=new FormData(form);
 const values=Object.fromEntries([...fd].map(([k,v])=>[k,String(v).trim()]));
 if(form.id==="checkout-address"){
   const {street,unit,postcode,city,state:region}=values;
   if(!street||!city){error("Enter a street address and city.");return}
   checkoutAddress={label:"Delivery address",street,unit,postcode,city,state:region};
   checkoutSharing();return;
 }
 if(form.id==="identity"){
   const email=values.email.toLowerCase();
   candidate=profiles.find(p=>p.email===email);
   if(!candidate){error("This email has no demo account. You can enter a delivery address instead.");return}
   verification();return;
 }
 if(form.id==="verify"){
   if(values.code!=="123456"){error("Enter the six-digit preview code shown above.");return}
   activeEmail=candidate.email;localStorage.setItem(sessionKey,JSON.stringify(activeEmail));addresses();return;
 }
 if(!active()){entry();return}
 if(form.id==="address"){
   if(!values.label||!values.street||!values.city){error("Enter an address label, street and city.");return}
   values.code="ALM-"+uid().slice(0,8).toUpperCase();
   active().addresses.unshift(values);
   selected=values;
   writeProfiles();addresses("Address saved to your Alamat account.");return;
 }
 if(form.id==="code-search"){
   const code=values.code.toUpperCase();
   const match=activeEmail===seededEmail && code===legacyHomeCode ? sampleAddress.code : code;
   const address=savedAddresses(active()).find(a=>String(addressCode(a) ?? "").toUpperCase()===match);
   if(!address){error("That code is unavailable in this address book.");return}
   selected=address;
   addresses();
 }
});
if(query.has("view")||!checkoutIsPending()){
 back.hidden=true;screen("Open Alamat at checkout","<p>Choose Use Alamat from either shop’s delivery address options.</p>");
}else{
 back.textContent="Cancel and return to "+source.name;back.href=at(source.file,{state,result:"cancelled"});
 loadTemiangDemo().then(scenario => { temiang = scenario; entry(); });
}
