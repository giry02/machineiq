(function () {
  'use strict';
  var model = window.MIQLoginRecoveryModel;
  if (!model) return;
  function attach(options) {
    var ctx = model.context(location.search);
    if (!ctx.internal && !ctx.preview) return null;
    var doc = document, gate = model.gate(), clock = null, retryClock = null;
    var emailReply = null, recoveryReply = null, forceRequired = false, resendUntil = 0, sendUntil = 0;
    var query = new URLSearchParams(location.search);
    // Explicit local fixture only. No production endpoint, SMTP or account write is invoked here.
    var adapter = ctx.preview ? model.fixture({scenario:ctx.scenario,internal:ctx.internal,
      expirySeconds:Number(query.get('expiryPreviewSeconds')), retrySeconds:Number(query.get('retryPreviewSeconds')),
      resendRateLimited:query.get('resendPreview')==='limited'}) : null;
    function el(id) { return doc.getElementById(id); }
    var form=el('loginForm'), links=el('loginLinks'), panel=el('internalEmailPanel'), dialog=el('dormantRecoveryDialog');
    function alert(id,message,kind){options.alert(el(id),message,kind);}
    function stopClocks(){if(clock)clearInterval(clock);if(retryClock)clearInterval(retryClock);clock=retryClock=null;}
    function busy(on){
      [el('loginSubmit'),el('internalVerify'),el('internalResend'),el('dormantSend'),el('forcedPasswordForm').querySelector('button[type="submit"]')].forEach(function(button){button.disabled=on;});
      [form,panel,dialog,el('forcedPasswordForm')].forEach(function(node){node.setAttribute('aria-busy',String(on));});
      if(!on&&emailReply&&model.remaining(emailReply.expiresAt,Date.now())===0)el('internalVerify').disabled=true;
      if(!on&&Date.now()<resendUntil)el('internalResend').disabled=true;
      if(!on&&Date.now()<sendUntil)el('dormantSend').disabled=true;
    }
    function clearSecrets(){el('internalAuthCode').value='';el('loginPassword').value='';el('forcedPassword').value='';el('forcedPasswordConfirm').value='';}
    function toLogin(message,kind){
      stopClocks();emailReply=recoveryReply=null;forceRequired=false;resendUntil=sendUntil=0;panel.hidden=true;el('forcedPasswordPanel').hidden=true;
      el('internalResend').textContent='재발송';el('dormantSend').textContent='임시 비밀번호 받기';
      form.hidden=false;links.hidden=ctx.internal;busy(false);clearSecrets();
      alert('loginStatus',message||'',kind);el('loginPassword').focus();
    }
    function cancel(message){gate.cancel();if(adapter)adapter.cancel();if(dialog.open)dialog.close();toLogin(message||'처리를 취소했습니다.','info');}
    // Cancel never mutates account status or treats a pending send as success.
    function cancelToLogin(){cancel('처리를 취소했습니다.');}
    function failure(result){
      var messages={SUSPENDED:'사용 중지된 계정입니다. 관리자에게 문의해 주세요.',WITHDRAWN:'탈퇴한 계정은 로그인할 수 없습니다.',
        LOCKED:'잠긴 계정입니다. 기존 잠금 해제 절차를 이용해 주세요.',EMPLOYEE_ENDED:'이용 권한이 종료된 계정입니다. 내부 담당자에게 문의해 주세요.',
        DORMANT:'등록 이메일 또는 복구 가능 여부를 확인할 수 없습니다. 담당자에게 문의해 주세요.'};
      alert('loginStatus',messages[result.accountStatus]||(result.outcome==='unavailable'?'인증 API가 연결되지 않았습니다. 실제 인증은 수행되지 않았습니다.':'사용자 ID와 비밀번호 또는 이용 상태를 확인해 주세요.'),'danger');
    }
    function run(method,input,done,statusId,startMessage){
      if(!adapter){failure({outcome:'unavailable'});return;}
      var request=gate.begin();if(request===null)return;
      busy(true);if(statusId)alert(statusId,startMessage,'info');
      Promise.resolve().then(function(){return adapter[method](input);}).then(function(raw){
        if(!gate.finish(request))return;busy(false);done(model.reply(raw));
      },function(){if(!gate.finish(request))return;busy(false);alert(statusId||'loginStatus','요청에 실패했습니다. 다시 시도해 주세요.','danger');});
    }
    function showEmail(result){
      stopClocks();emailReply=result;resendUntil=0;form.hidden=true;links.hidden=true;panel.hidden=false;
      el('internalVerify').disabled=false;el('internalResend').disabled=false;el('internalResend').textContent='재발송';
      el('internalMaskedEmail').textContent=result.maskedEmail;el('internalAuthCode').value='';
      options.clearErrors(panel);alert('internalAuthStatus','등록 이메일 인증번호 발송 성공 응답을 시연했습니다. 실제 메일은 발송하지 않습니다.','info');
      function tick(){
        var left=model.remaining(result.expiresAt,Date.now());
        el('internalAuthClock').textContent=left?'인증 시간 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'인증 시간이 만료되었습니다.';
        if(!left){clearInterval(clock);clock=null;el('internalVerify').disabled=true;alert('internalAuthStatus','인증 시간이 만료되었습니다. 인증번호를 다시 요청해 주세요.','danger');}
      }
      tick();if(model.remaining(result.expiresAt,Date.now()))clock=setInterval(tick,1000);el('internalAuthCode').focus();
    }
    function showDormant(result){
      recoveryReply=result;el('dormantMaskedEmail').textContent=result.maskedEmail;
      el('dormantSend').hidden=false;el('dormantCancel').hidden=false;el('dormantBack').hidden=true;
      alert('dormantRecoveryStatus','');dialog.showModal();el('dormantSend').focus();
    }
    function resolved(result){
      if(result.outcome==='dormant-confirmation'){showDormant(result);return;}
      if(result.outcome==='email-code-required'){showEmail(result);return;}
      if(result.outcome==='change-required'){
        stopClocks();emailReply=null;forceRequired=true;panel.hidden=true;clearSecrets();
        options.openForced();alert('forcedPasswordStatus','임시 로그인 후 비밀번호 변경 단계를 시연합니다. 실제 로그인·계정 상태 변경은 수행하지 않습니다.','info');return;
      }
      if(result.outcome==='authenticated'){toLogin((ctx.internal?'이메일 인증을 포함한 ':'')+'로그인 시연을 완료했습니다. 실제 로그인·토큰 발급은 수행하지 않습니다.','success');return;}
      failure(result);
    }
    function retry(result,button,statusId,normalLabel){
      var until=Date.now()+result.retryAfterSeconds*1000;
      if(button.id==='internalResend')resendUntil=until;else sendUntil=until;
      if(retryClock)clearInterval(retryClock);
      function tick(){var left=model.remaining(until,Date.now());button.disabled=left>0;button.textContent=left?normalLabel+' ('+left+'초)':normalLabel;
        if(!left){clearInterval(retryClock);retryClock=null;alert(statusId,'다시 요청할 수 있습니다.','info');}}
      alert(statusId,'응답의 재요청 제한 시간이 지난 후 다시 요청할 수 있습니다.','warning');tick();retryClock=setInterval(tick,1000);
    }
    var securityCatalog=window.MIQInternalSecurityNotice;
    function securityNotice(language){
      if(!ctx.internal||!securityCatalog)return;
      var item=securityCatalog.messages[language]||securityCatalog.messages.ko;
      var notice=el('internalEmployeeNotice');
      notice.textContent=item.text;notice.lang=language in securityCatalog.messages?language:'ko';notice.dir=item.direction;
    }
    if(ctx.internal){
      el('loginSubmit').setAttribute('data-i18n-key','web.m0027');
      el('loginSubmit').textContent=window.MIQI18n?window.MIQI18n.t('web.m0027'):'인증 코드 발송';
      securityNotice(window.MIQI18n?window.MIQI18n.language():'ko');
      doc.addEventListener('miq:languagechange',function(event){securityNotice(event.detail.language);});
    }
    el('internalEmployeeNotice').hidden=!ctx.internal;
    el('authPrototypeNotice').hidden=!ctx.preview;
    if(ctx.internal){
      doc.querySelector('.aae-page-heading p').textContent='등록한 사용자 ID 또는 이메일로 내부 서비스에 로그인하세요.';
      links.hidden=true;
      // Internal recovery uses the same registered-email flow; retain its established entry point.
    }
    el('internalAuthForm').addEventListener('submit',function(event){
      event.preventDefault();if(!emailReply||gate.isBusy())return;options.clearErrors(panel);
      var code=el('internalAuthCode').value.trim();
      if(!/^\d{6}$/.test(code)){options.error(el('internalAuthCode'),'6자리 숫자 인증번호를 입력해 주세요.');el('internalAuthCode').focus();return;}
      var ref=emailReply.challengeRef;
      run('verify',{challengeRef:ref,code:code},function(result){
        if(result.outcome==='code-mismatch'){options.error(el('internalAuthCode'),'인증번호가 일치하지 않습니다.');alert('internalAuthStatus','인증번호를 확인해 주세요.','danger');return;}
        if(result.outcome==='expired'){el('internalVerify').disabled=true;alert('internalAuthStatus','인증이 만료되었습니다. 다시 요청해 주세요.','danger');return;}
        resolved(result);
      },'internalAuthStatus','인증번호를 확인하고 있습니다.');
    });
    el('internalResend').addEventListener('click',function(){
      if(!emailReply)return;
      run('resend',{challengeRef:emailReply.challengeRef},function(result){
        if(result.outcome==='email-code-required')showEmail(result);
        else if(result.outcome==='rate-limited')retry(result,el('internalResend'),'internalAuthStatus','재발송');
        else alert('internalAuthStatus','인증번호를 발송하지 못했습니다. 로그인부터 다시 시도해 주세요.','danger');
      },'internalAuthStatus','인증번호를 다시 요청하고 있습니다.');
    });
    el('internalCancel').addEventListener('click',cancelToLogin);
    el('dormantCancel').addEventListener('click',cancelToLogin);
    dialog.addEventListener('cancel',function(event){event.preventDefault();cancelToLogin();});
    el('dormantBack').addEventListener('click',function(){if(dialog.open)dialog.close();gate.cancel();toLogin('임시 비밀번호 발송 성공 상태를 시연했습니다. 다음 로그인으로 비밀번호 변경 단계를 확인하세요. 실제 메일·계정 변경은 없습니다.','info');});
    el('dormantSend').addEventListener('click',function(){
      if(!recoveryReply||!recoveryReply.recoveryAllowed)return;
      run('sendTemporary',{challengeRef:recoveryReply.challengeRef},function(result){
        if(result.outcome==='sent'){
          alert('dormantRecoveryStatus','등록 이메일로 임시 비밀번호가 발송된 상태를 시연했습니다. 휴면 해제는 아직 완료되지 않았습니다. 실제 메일은 발송하지 않습니다.','success');
          el('dormantSend').hidden=true;el('dormantCancel').hidden=true;el('dormantBack').hidden=false;el('dormantBack').focus();
        }else if(result.outcome==='rate-limited')retry(result,el('dormantSend'),'dormantRecoveryStatus','임시 비밀번호 받기');
        else alert('dormantRecoveryStatus','임시 비밀번호를 발송하지 못했습니다. 다시 요청하거나 취소해 주세요. 계정 상태는 변경되지 않았습니다.','danger');
      },'dormantRecoveryStatus','임시 비밀번호를 요청하고 있습니다.');
    });
    window.addEventListener('pagehide',function(){gate.cancel();stopClocks();if(adapter)adapter.cancel();clearSecrets();});
    return {handlesLogin:function(){return true;}, handlesForcedChange:function(){return forceRequired;},
      login:function(input){run('login',input,resolved,'loginStatus','사용자 ID와 비밀번호를 확인하고 있습니다.');},
      changePassword:function(value){
        run('changePassword',{password:value},function(result){
          if(result.outcome==='password-changed')toLogin('새 비밀번호 설정 시연을 완료했습니다. 실제 비밀번호·계정 상태는 변경하지 않았습니다.','success');
          else alert('forcedPasswordStatus','비밀번호 변경에 실패했습니다. 다시 시도해 주세요.','danger');
        },'forcedPasswordStatus','비밀번호 변경 결과를 확인하고 있습니다.');
      }};
  }
  window.MIQLoginRecoveryUI={attach:attach};
})();
