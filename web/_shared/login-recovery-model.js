(function (root, factory) {
  'use strict';
  var model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.MIQLoginRecoveryModel = model;
})(typeof window === 'object' ? window : globalThis, function () {
  'use strict';
  var INTERNAL_PORTALS = ['admin', 'service', 'internal'];
  var SCENARIOS = ['active', 'dormant', 'send-failure', 'rate-limited', 'no-email', 'suspended', 'withdrawn', 'locked', 'employee-ended', 'temporary'];
  function context(search) {
    var query = new URLSearchParams(search || '');
    var portal = query.get('portal') || '';
    return {internal: INTERNAL_PORTALS.indexOf(portal) !== -1, portal: portal,
      preview: query.get('authPreview') === '1',
      scenario: SCENARIOS.indexOf(query.get('scenario')) !== -1 ? query.get('scenario') : 'active'};
  }
  function maskedEmail(value) {
    return typeof value === 'string' && value.length <= 200 && /^[A-Za-z0-9._*+-]+@[A-Za-z0-9.*-]+\.[A-Za-z*]{2,}$/.test(value) && value.split('@')[0].indexOf('*') !== -1 ? value : '';
  }
  function seconds(value) { return Number.isFinite(value) && value >= 0 && value <= 86400 ? value : 0; }
  function remaining(deadline, now) { return Math.max(0, Math.ceil((deadline - now) / 1000)); }
  // Local view-model boundary, NOT an agreed backend DTO. Drop unexpected values and secrets.
  function reply(raw) {
    if (!raw || typeof raw !== 'object') return {outcome:'unavailable'};
    var status = String(raw.accountStatus || '');
    var blocked = ['SUSPENDED', 'WITHDRAWN', 'LOCKED', 'EMPLOYEE_ENDED'];
    if (blocked.indexOf(status) !== -1) return {outcome:status === 'LOCKED' ? 'locked' : 'rejected', accountStatus:status};
    var out = {outcome:String(raw.outcome || 'unavailable'), accountStatus:status,
      maskedEmail:maskedEmail(raw.maskedEmail), retryAfterSeconds:seconds(raw.retryAfterSeconds)};
    if (typeof raw.challengeRef === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(raw.challengeRef)) out.challengeRef = raw.challengeRef;
    // Integration must map its opaque server challenge here; never put JWT/password/code in this field.
    if (out.outcome === 'dormant-confirmation') {
      if (status !== 'DORMANT' || raw.recoveryAllowed !== true || !out.maskedEmail || !out.challengeRef) return {outcome:'rejected',accountStatus:status};
      out.recoveryAllowed = true;
    } else if (out.outcome === 'email-code-required') {
      if (!['ACTIVE','DORMANT'].includes(status) || !out.maskedEmail || !out.challengeRef || !Number.isFinite(raw.expiresAt)) return {outcome:'unavailable'};
      out.expiresAt = raw.expiresAt;
    } else if (out.outcome === 'authenticated' && status !== 'ACTIVE') return {outcome:'rejected',accountStatus:status};
    else if (out.outcome === 'change-required' && !['ACTIVE','DORMANT'].includes(status)) return {outcome:'rejected',accountStatus:status};
    else if (out.outcome === 'sent' && status !== 'DORMANT') return {outcome:'rejected',accountStatus:status};
    else if (!['authenticated','change-required','sent','failed','rate-limited','expired','code-mismatch','password-changed','rejected','locked','unavailable'].includes(out.outcome)) return {outcome:'unavailable'};
    return out;
  }
  function gate() {
    var sequence = 0, busy = false;
    return {begin:function(){if(busy)return null;busy=true;return ++sequence;},
      finish:function(id){if(!busy||id!==sequence)return false;busy=false;return true;},
      cancel:function(){sequence++;busy=false;}, isBusy:function(){return busy;}};
  }
  function fixture(options) {
    options = options || {};
    var now = options.now || Date.now;
    var wait = options.wait || function(){return new Promise(function(resolve){setTimeout(resolve,350);});};
    var scenario = SCENARIOS.includes(options.scenario) ? options.scenario : 'active';
    var internal = options.internal === true, sent = false, challenge = null, recoveryRef = null, sequence = 0, epoch = 0, changeAllowed = false;
    var resendUntil = 0, sendUntil = 0;
    // Review controls only; 180s comes from AS-IS temporary JWT configuration, not proven expiry enforcement.
    var expirySeconds = seconds(options.expirySeconds) || 180;
    var reviewRetrySeconds = seconds(options.retrySeconds) || 8;
    var email = 'f***@s***.co.kr';
    function createChallenge(status) {
      challenge = {ref:'fixture-email-'+(++sequence), expiresAt:now()+expirySeconds*1000, status:status};
      return {outcome:'email-code-required', accountStatus:status, maskedEmail:email, challengeRef:challenge.ref, expiresAt:challenge.expiresAt};
    }
    function restricted() {
      var statuses={'suspended':'SUSPENDED','withdrawn':'WITHDRAWN','locked':'LOCKED','employee-ended':'EMPLOYEE_ENDED'};
      return statuses[scenario] ? {outcome:'rejected',accountStatus:statuses[scenario]} : null;
    }
    return {
      login:async function(input) {
        // Prototype credentials only. The real adapter must authenticate on the server.
        var accepted = input && input.password === 'password12!@', requestEpoch = epoch;
        await wait();
        if(requestEpoch!==epoch)return {outcome:'unavailable'};
        if(!accepted)return {outcome:'rejected'};
        var denied=restricted();if(denied)return denied;
        if(scenario==='no-email')return {outcome:'rejected',accountStatus:'DORMANT'};
        if(['dormant','send-failure','rate-limited'].includes(scenario)&&!sent){
          recoveryRef='fixture-recovery-'+(++sequence);
          return {outcome:'dormant-confirmation',accountStatus:'DORMANT',recoveryAllowed:true,maskedEmail:email,challengeRef:recoveryRef};
        }
        var status=sent?'DORMANT':'ACTIVE';
        if(internal)return createChallenge(status);
        changeAllowed=sent||scenario==='temporary';
        return {outcome:changeAllowed?'change-required':'authenticated',accountStatus:status};
      },
      sendTemporary:async function(input) {
        var retry=remaining(sendUntil,now()), requestEpoch=epoch;await wait();
        if(requestEpoch!==epoch)return {outcome:'unavailable'};
        if(!input||!recoveryRef||input.challengeRef!==recoveryRef||!['dormant','send-failure','rate-limited'].includes(scenario))return {outcome:'rejected'};
        if(retry)return {outcome:'rate-limited',retryAfterSeconds:retry};
        if(scenario==='send-failure')return {outcome:'failed'};
        if(scenario==='rate-limited'&&!sendUntil){sendUntil=now()+reviewRetrySeconds*1000;return {outcome:'rate-limited',retryAfterSeconds:reviewRetrySeconds};}
        sent=true;recoveryRef=null;return {outcome:'sent',accountStatus:'DORMANT'};
      },
      verify:async function(input) {
        var current=challenge, requestEpoch=epoch;await wait();
        if(requestEpoch!==epoch)return {outcome:'expired'};
        if(!current||challenge!==current||!input||current.ref!==input.challengeRef)return {outcome:'expired'};
        if(remaining(current.expiresAt,now())===0)return {outcome:'expired'};
        if(input.code!=='123456')return {outcome:'code-mismatch'};
        challenge=null;
        changeAllowed=sent||scenario==='temporary';
        return {outcome:changeAllowed?'change-required':'authenticated',accountStatus:current.status};
      },
      resend:async function(input) {
        var current=challenge,retry=remaining(resendUntil,now()),requestEpoch=epoch;await wait();
        if(requestEpoch!==epoch)return {outcome:'expired'};
        if(!current||challenge!==current||!input||current.ref!==input.challengeRef)return {outcome:'expired'};
        if(retry)return {outcome:'rate-limited',retryAfterSeconds:retry};
        if(options.resendRateLimited&&!resendUntil){resendUntil=now()+reviewRetrySeconds*1000;return {outcome:'rate-limited',retryAfterSeconds:reviewRetrySeconds};}
        return createChallenge(current.status);
      },
      changePassword:async function(input){var requestEpoch=epoch;await wait();if(requestEpoch!==epoch||!changeAllowed)return {outcome:'rejected'};
        if(!input||input.password==='password12!@')return {outcome:'rejected'};
        sent=false;challenge=null;changeAllowed=false;return {outcome:'password-changed'};},
      cancel:function(){epoch++;challenge=null;recoveryRef=null;changeAllowed=false;}
    };
  }
  return {context:context,maskedEmail:maskedEmail,reply:reply,remaining:remaining,gate:gate,fixture:fixture,scenarios:SCENARIOS.slice()};
});
